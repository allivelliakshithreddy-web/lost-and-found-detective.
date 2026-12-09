import { getDb } from '../database/db.js';
import { GeminiType, generateStructuredJsonWithGemini } from '../services/geminiService.js';
import { tokenize } from '../utils/scoring.js';

function buildFallbackQuestions(lostItem, foundItem) {
  const questions = [];
  const privateDetail =
    foundItem.private_identifying_details ||
    foundItem.distinctive_characteristics ||
    lostItem.private_verification_notes ||
    lostItem.distinctive_features ||
    '';

  if (foundItem.category === 'Electronics') {
    questions.push({
      question_text: 'What is the protective case color, wallpaper, or visible mark/engraving on the device?',
      expected_answer_hint: privateDetail || foundItem.description,
    });
    questions.push({
      question_text: 'What approximate storage capacity, model variant, or battery/charging state does the item have?',
      expected_answer_hint: `${foundItem.description} ${privateDetail}`,
    });
    questions.push({
      question_text: 'Can you describe any sticker, serial fragment, or unique accessory attached to it?',
      expected_answer_hint: `${foundItem.distinctive_characteristics || ''} ${privateDetail}`,
    });
  } else if (foundItem.category === 'Identity Cards') {
    questions.push({
      question_text: 'What holder, sleeve, or lanyard color/design was attached to the card (if any)?',
      expected_answer_hint: `${foundItem.distinctive_characteristics || ''} ${privateDetail}`,
    });
    questions.push({
      question_text: 'Which department or student classification is printed on the card, and are there any stickers on the back?',
      expected_answer_hint: `${privateDetail || foundItem.description}`,
    });
    questions.push({
      question_text: 'Provide the last 3 characters of the card identifier or describe a unique crease/scuff.',
      expected_answer_hint: `${privateDetail || lostItem.private_verification_notes || 'verified id holder'}`,
    });
  } else if (foundItem.category === 'Bags' || foundItem.category === 'Wallets and Money') {
    questions.push({
      question_text: 'Name at least two items stored inside the main or front compartment.',
      expected_answer_hint: `${privateDetail || foundItem.distinctive_characteristics || foundItem.description}`,
    });
    questions.push({
      question_text: 'Are there any pins, keychains, tags, or patches attached to the exterior?',
      expected_answer_hint: `${foundItem.distinctive_characteristics || ''} ${privateDetail}`,
    });
    questions.push({
      question_text: 'Describe any wear mark, brand emblem detail, or pocket feature.',
      expected_answer_hint: `${foundItem.description} ${privateDetail}`,
    });
  } else {
    questions.push({
      question_text: 'Describe a private identifying mark, label, or inscription not visible in public summaries.',
      expected_answer_hint: `${privateDetail || foundItem.distinctive_characteristics || foundItem.description}`,
    });
    questions.push({
      question_text: 'What accessory, pouch, or secondary item accompanied it when lost?',
      expected_answer_hint: `${lostItem.distinctive_features || ''} ${privateDetail}`,
    });
    questions.push({
      question_text: 'Confirm the exact material, brand mark, or color accent of the item.',
      expected_answer_hint: `${foundItem.description} ${privateDetail}`,
    });
  }

  return questions;
}

/**
 * AGENT 5: OWNERSHIP VERIFICATION AGENT
 * Generates private verification questions and evaluates claimant responses without leaking answers.
 */
export async function generateVerificationQuestionsForMatch(matchId) {
  const db = getDb();
  const existing = db
    .prepare('SELECT id, match_id, question_text, question_order FROM verification_questions WHERE match_id = ? ORDER BY question_order ASC')
    .all(matchId);

  if (existing.length > 0) {
    return existing;
  }

  const match = db.prepare('SELECT * FROM potential_matches WHERE id = ?').get(matchId);
  if (!match) throw new Error('Match record not found');

  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(match.lost_item_id);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(match.found_item_id);

  let generated = null;
  const geminiQuestions = await generateStructuredJsonWithGemini(
    `You are an Ownership Verification Agent. Generate exactly 3 targeted, non-leading verification questions to prove ownership of a found campus item. Never include the answer inside the question text.
Category: ${foundItem.category}
Found Item Description: ${foundItem.description}
Found Item Private Identifying Details: ${foundItem.private_identifying_details || 'Not specified'}
Found Item Distinctive Characteristics: ${foundItem.distinctive_characteristics || 'Not specified'}
Lost Item Private Notes: ${lostItem.private_verification_notes || 'Not specified'}`,
    {
      type: GeminiType.OBJECT,
      properties: {
        questions: {
          type: GeminiType.ARRAY,
          items: {
            type: GeminiType.OBJECT,
            properties: {
              question_text: { type: GeminiType.STRING },
              expected_answer_hint: { type: GeminiType.STRING },
            },
            required: ['question_text', 'expected_answer_hint'],
          },
        },
      },
      required: ['questions'],
    }
  );

  if (geminiQuestions?.questions?.length >= 2) {
    generated = geminiQuestions.questions.slice(0, 3);
  } else {
    generated = buildFallbackQuestions(lostItem, foundItem);
  }

  const insertStmt = db.prepare(
    `INSERT INTO verification_questions (match_id, question_text, expected_answer_hint, question_order)
     VALUES (?, ?, ?, ?)`
  );

  generated.forEach((q, idx) => {
    insertStmt.run(matchId, q.question_text, q.expected_answer_hint, idx + 1);
  });

  db.prepare(
    `UPDATE potential_matches SET status = 'verification_requested', updated_at = datetime('now')
     WHERE id = ? AND status = 'pending'`
  ).run(matchId);

  return db
    .prepare('SELECT id, match_id, question_text, question_order FROM verification_questions WHERE match_id = ? ORDER BY question_order ASC')
    .all(matchId);
}

export async function evaluateVerificationSubmission({ matchId, claimantUserId, answers }) {
  const db = getDb();
  const match = db.prepare('SELECT * FROM potential_matches WHERE id = ?').get(matchId);
  if (!match) throw new Error('Match not found');

  const questions = db
    .prepare('SELECT * FROM verification_questions WHERE match_id = ? ORDER BY question_order ASC')
    .all(matchId);
  const foundItem = db.prepare('SELECT * FROM found_items WHERE id = ?').get(match.found_item_id);
  const lostItem = db.prepare('SELECT * FROM lost_items WHERE id = ?').get(match.lost_item_id);

  const pairs = questions.map((q) => {
    const userAnswer = answers.find((a) => a.question_id === q.id)?.answer || '';
    return {
      question_id: q.id,
      question_text: q.question_text,
      expected_hint: q.expected_answer_hint,
      claimant_answer: userAnswer,
    };
  });

  let evalScore = 0;
  let evalNotes = '';
  let passed = false;

  const geminiEval = await generateStructuredJsonWithGemini(
    `Evaluate whether a claimant's verification answers match the private details of a found campus item. Be strict against generic guesses and fair to synonymous wording.
Found Item Private Details: ${foundItem.private_identifying_details || foundItem.distinctive_characteristics || foundItem.description}
Lost Item Private Notes: ${lostItem.private_verification_notes || ''}
Q&A Pairs: ${JSON.stringify(pairs)}`,
    {
      type: GeminiType.OBJECT,
      properties: {
        score: { type: GeminiType.NUMBER },
        passed: { type: GeminiType.BOOLEAN },
        evaluation_notes: { type: GeminiType.STRING },
      },
      required: ['score', 'passed', 'evaluation_notes'],
    }
  );

  if (geminiEval && typeof geminiEval.score === 'number') {
    evalScore = Math.max(0, Math.min(100, Math.round(geminiEval.score)));
    passed = Boolean(geminiEval.passed && evalScore >= 60);
    evalNotes = `${geminiEval.evaluation_notes} (Evaluated by Gemini Verification Agent)`;
  } else {
    // Deterministic multi-token verification matcher
    let totalPoints = 0;
    const matchedReasons = [];

    const secretCorpus = tokenize(
      `${foundItem.private_identifying_details || ''} ${foundItem.distinctive_characteristics || ''} ${
        foundItem.description || ''
      } ${lostItem.private_verification_notes || ''} ${lostItem.distinctive_features || ''}`
    );
    const secretSet = new Set(secretCorpus);

    pairs.forEach((p, idx) => {
      const hintTokens = new Set([...tokenize(p.expected_hint), ...secretSet]);
      const ansTokens = tokenize(p.claimant_answer);
      const hits = ansTokens.filter((t) => hintTokens.has(t));

      if (hits.length >= 2) {
        totalPoints += 35;
        matchedReasons.push(`Q${idx + 1}: strong detail alignment`);
      } else if (hits.length === 1 || p.claimant_answer.trim().length >= 8) {
        totalPoints += hits.length === 1 ? 24 : 12;
        matchedReasons.push(`Q${idx + 1}: partial detail alignment`);
      } else {
        matchedReasons.push(`Q${idx + 1}: insufficient private detail match`);
      }
    });

    evalScore = Math.min(100, Math.round(totalPoints));
    passed = evalScore >= 60;
    evalNotes = `${matchedReasons.join('; ')}. (Evaluated in deterministic fallback mode)`;
  }

  const status = passed ? 'passed' : 'failed';

  const insertRes = db
    .prepare(
      `INSERT INTO verification_responses (
        match_id, claimant_user_id, answers_json, evaluation_score, evaluation_notes, status
      ) VALUES (?, ?, ?, ?, ?, ?)`
    )
    .run(matchId, claimantUserId, JSON.stringify(answers), evalScore, evalNotes, status);

  const newMatchStatus = passed ? 'verified_passed' : 'verified_failed';
  db.prepare(`UPDATE potential_matches SET status = ?, updated_at = datetime('now') WHERE id = ?`).run(
    newMatchStatus,
    matchId
  );

  db.prepare(`UPDATE lost_items SET status = 'verification_pending', updated_at = datetime('now') WHERE id = ?`).run(
    match.lost_item_id
  );

  // Create or update recovery record for admin supervised handover review when verification passes
  if (passed) {
    const existingRecovery = db.prepare('SELECT id, audit_trail FROM recovery_records WHERE match_id = ?').get(matchId);
    const stepEntry = {
      timestamp: new Date().toISOString(),
      actor: 'Ownership Verification Agent',
      action: `Claimant verification PASSED (${evalScore}%). Queued for administrator supervised handover approval.`,
    };

    if (!existingRecovery) {
      db.prepare(
        `INSERT INTO recovery_records (
          match_id, lost_item_id, found_item_id, claimant_user_id, finder_user_id,
          handover_location, audit_trail, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 'pending_admin_approval', ?)`
      ).run(
        matchId,
        match.lost_item_id,
        match.found_item_id,
        claimantUserId,
        foundItem.user_id,
        'Campus Security & Lost-and-Found Desk (Student Union Room 104)',
        JSON.stringify([stepEntry]),
        match.is_demo
      );
    }
  }

  return {
    response_id: Number(insertRes.lastInsertRowid),
    match_id: matchId,
    evaluation_score: evalScore,
    evaluation_notes: evalNotes,
    status,
    requires_admin_approval: passed,
  };
}
