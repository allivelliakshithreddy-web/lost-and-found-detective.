import crypto from 'crypto';
import { getDb } from '../database/db.js';
import { broadcastAgentEvent, broadcastRealtimeEvent } from '../services/sseService.js';
import { runImageIntelligenceAgent } from './imageIntelligenceAgent.js';
import { runLostItemAnalysisAgent } from './lostItemAnalysisAgent.js';
import { runFoundItemAnalysisAgent } from './foundItemAnalysisAgent.js';
import { runIntelligentMatchingAgent } from './intelligentMatchingAgent.js';
import { generateVerificationQuestionsForMatch } from './ownershipVerificationAgent.js';
import { createNotification, notifyAllAdmins } from './notificationRecoveryAgent.js';

export const AGENT_METADATA = [
  {
    agent_key: 'image_intelligence',
    agent_name: 'Image Intelligence Agent',
    role: 'Computer Vision & Visual Feature Extractor',
  },
  {
    agent_key: 'lost_item_analysis',
    agent_name: 'Lost Item Analysis Agent',
    role: 'Lost Report NLP & Context Profiler',
  },
  {
    agent_key: 'found_item_analysis',
    agent_name: 'Found Item Analysis Agent',
    role: 'Found Report & Privacy Safeguard Profiler',
  },
  {
    agent_key: 'intelligent_matching',
    agent_name: 'Intelligent Matching Agent',
    role: 'Multi-Factor Weighted Candidate Ranker',
  },
  {
    agent_key: 'ownership_verification',
    agent_name: 'Ownership Verification Agent',
    role: 'Private Challenge Generator & Evaluator',
  },
  {
    agent_key: 'notification_recovery',
    agent_name: 'Notification & Recovery Agent',
    role: 'Real-Time Dispatch & Handover Coordinator',
  },
];

function startExecution({ workflowRunId, agentKey, agentName, assignedTask, triggerEvent, itemType, itemId, matchId = null, inputSummary = '', isDemo = 0 }) {
  const db = getDb();
  const startedAt = new Date().toISOString();
  const res = db
    .prepare(
      `INSERT INTO agent_executions (
        workflow_run_id, agent_key, agent_name, status, assigned_task, trigger_event,
        item_type, item_id, match_id, input_summary, started_at, is_demo
      ) VALUES (?, ?, ?, 'Processing', ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(workflowRunId, agentKey, agentName, assignedTask, triggerEvent, itemType, itemId, matchId, inputSummary, startedAt, isDemo ? 1 : 0);

  const execId = Number(res.lastInsertRowid);
  const row = db.prepare('SELECT * FROM agent_executions WHERE id = ?').get(execId);
  broadcastAgentEvent('agent_execution', row);
  return { execId, startMs: Date.now() };
}

function finishExecution({ execId, startMs, status = 'Completed', outputSummary, outputPayload = null, executionMode = 'fallback_metadata', errorMessage = null }) {
  const db = getDb();
  const completedAt = new Date().toISOString();
  const durationMs = Math.max(12, Date.now() - startMs);

  db.prepare(
    `UPDATE agent_executions
     SET status = ?, output_summary = ?, output_payload = ?, execution_mode = ?,
         error_message = ?, completed_at = ?, duration_ms = ?, updated_at = datetime('now')
     WHERE id = ?`
  ).run(
    status,
    outputSummary,
    outputPayload ? JSON.stringify(outputPayload) : null,
    executionMode,
    errorMessage,
    completedAt,
    durationMs,
    execId
  );

  const row = db.prepare('SELECT * FROM agent_executions WHERE id = ?').get(execId);
  broadcastAgentEvent('agent_execution', row);
  return row;
}

/**
 * Central multi-agent orchestration pipeline triggered on new lost or found item reports.
 */
export async function orchestrateItemReportWorkflow({ itemType, itemId, isDemo = false }) {
  const db = getDb();
  const workflowRunId = `wf-${crypto.randomBytes(5).toString('hex')}`;
  const table = itemType === 'lost' ? 'lost_items' : 'found_items';
  const item = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(itemId);
  if (!item) throw new Error(`Item ${itemType}#${itemId} not found`);

  const triggerEvent = `New ${itemType}-item report #${itemId}: ${item.item_name}`;
  const executionTimeline = [];

  // STEP 1: Image Intelligence Agent
  const imgExec = startExecution({
    workflowRunId,
    agentKey: 'image_intelligence',
    agentName: 'Image Intelligence Agent',
    assignedTask: `Analyze visual features & metadata for ${itemType} item "${item.item_name}"`,
    triggerEvent,
    itemType,
    itemId,
    inputSummary: item.image_path ? `Image uploaded: ${item.image_path}` : 'No photograph uploaded (metadata mode)',
    isDemo,
  });

  let imageAnalysis;
  try {
    imageAnalysis = await runImageIntelligenceAgent({ itemType, itemId, item });
    executionTimeline.push(
      finishExecution({
        execId: imgExec.execId,
        startMs: imgExec.startMs,
        status: 'Completed',
        outputSummary: `Identified ${imageAnalysis.object_type} (${imageAnalysis.main_color}, brand: ${imageAnalysis.brand}) via ${imageAnalysis.analysis_mode}`,
        outputPayload: imageAnalysis,
        executionMode: imageAnalysis.analysis_mode,
      })
    );
  } catch (err) {
    executionTimeline.push(
      finishExecution({
        execId: imgExec.execId,
        startMs: imgExec.startMs,
        status: 'Failed',
        outputSummary: 'Image Intelligence failed',
        errorMessage: err.message,
      })
    );
    throw err;
  }

  // STEP 2: Lost or Found Item Analysis Agent
  let profile = null;
  if (itemType === 'lost') {
    const lostExec = startExecution({
      workflowRunId,
      agentKey: 'lost_item_analysis',
      agentName: 'Lost Item Analysis Agent',
      assignedTask: `Extract structured lost-item profile & spatial/temporal cues for #${itemId}`,
      triggerEvent,
      itemType,
      itemId,
      inputSummary: `${item.category} | ${item.last_known_location} | ${item.lost_datetime}`,
      isDemo,
    });
    profile = await runLostItemAnalysisAgent({ item, imageAnalysis });
    executionTimeline.push(
      finishExecution({
        execId: lostExec.execId,
        startMs: lostExec.startMs,
        status: 'Completed',
        outputSummary: `Extracted ${(profile.keywords || []).length} keywords; zone "${profile.location_zone}"`,
        outputPayload: profile,
        executionMode: profile.analysis_mode,
      })
    );
  } else {
    const foundExec = startExecution({
      workflowRunId,
      agentKey: 'found_item_analysis',
      agentName: 'Found Item Analysis Agent',
      assignedTask: `Build safeguarded found-item profile for #${itemId}`,
      triggerEvent,
      itemType,
      itemId,
      inputSummary: `${item.category} | ${item.found_location} | ${item.found_datetime}`,
      isDemo,
    });
    profile = await runFoundItemAnalysisAgent({ item, imageAnalysis });
    executionTimeline.push(
      finishExecution({
        execId: foundExec.execId,
        startMs: foundExec.startMs,
        status: 'Completed',
        outputSummary: `Safeguarded private details & extracted ${(profile.keywords || []).length} public match cues`,
        outputPayload: profile,
        executionMode: profile.analysis_mode,
      })
    );
  }

  // STEP 3: Intelligent Matching Agent
  const matchExec = startExecution({
    workflowRunId,
    agentKey: 'intelligent_matching',
    agentName: 'Intelligent Matching Agent',
    assignedTask: `Compare ${itemType} item #${itemId} against active campus ${itemType === 'lost' ? 'found' : 'lost'} inventory`,
    triggerEvent,
    itemType,
    itemId,
    inputSummary: `Comparing category ${item.category}, visual features, location, and timestamp`,
    isDemo,
  });

  const matches = await runIntelligentMatchingAgent({ triggerItemType: itemType, triggerItemId: itemId });
  const strongMatches = matches.filter((m) => m.overall_score >= 50);

  executionTimeline.push(
    finishExecution({
      execId: matchExec.execId,
      startMs: matchExec.startMs,
      status: strongMatches.length > 0 ? 'Completed' : 'Completed',
      outputSummary:
        strongMatches.length > 0
          ? `Identified ${strongMatches.length} potential match(es); top score ${strongMatches[0].overall_score}% (${strongMatches[0].confidence_level})`
          : 'No candidate matches above 50% threshold yet; report remains open for future matches.',
      outputPayload: {
        total_candidates_evaluated: matches.length,
        strong_candidates: strongMatches.map((m) => ({
          match_id: m.id,
          overall_score: m.overall_score,
          confidence_level: m.confidence_level,
        })),
      },
      executionMode: 'weighted_algorithm',
    })
  );

  // STEP 4 & 5: Ownership Verification Agent & Notification Agent (when strong candidate found)
  if (strongMatches.length > 0) {
    const topMatch = strongMatches[0];

    const verifyExec = startExecution({
      workflowRunId,
      agentKey: 'ownership_verification',
      agentName: 'Ownership Verification Agent',
      assignedTask: `Prepare private verification challenge for Match #${topMatch.id}`,
      triggerEvent,
      itemType,
      itemId,
      matchId: topMatch.id,
      inputSummary: `Confidence ${topMatch.overall_score}% (${topMatch.confidence_level})`,
      isDemo,
    });

    const questions = await generateVerificationQuestionsForMatch(topMatch.id);
    executionTimeline.push(
      finishExecution({
        execId: verifyExec.execId,
        startMs: verifyExec.startMs,
        status: 'Needs Attention',
        outputSummary: `Prepared ${questions.length} private ownership verification questions for Match #${topMatch.id}. Awaiting claimant response.`,
        outputPayload: { match_id: topMatch.id, question_count: questions.length },
        executionMode: imageAnalysis.analysis_mode === 'gemini_vision' ? 'gemini_ai' : 'fallback_metadata',
      })
    );

    const notifExec = startExecution({
      workflowRunId,
      agentKey: 'notification_recovery',
      agentName: 'Notification & Recovery Agent',
      assignedTask: `Alert owner & finder about ${strongMatches.length} potential match(es)`,
      triggerEvent,
      itemType,
      itemId,
      matchId: topMatch.id,
      inputSummary: `Top match #${topMatch.id} (${topMatch.overall_score}%)`,
      isDemo,
    });

    for (const m of strongMatches.slice(0, 3)) {
      createNotification({
        userId: m.lost_user_id,
        type: 'match_found',
        title: `Potential Match Found (${m.overall_score}%)`,
        message: `AI Detective found a ${m.confidence_level} for "${m.lost_item_name}". Please complete ownership verification.`,
        relatedItemType: 'lost',
        relatedItemId: m.lost_item_id,
        relatedMatchId: m.id,
        isDemo: isDemo ? 1 : 0,
      });

      createNotification({
        userId: m.found_user_id,
        type: 'match_found',
        title: `Match Candidate Identified (${m.overall_score}%)`,
        message: `Your found item "${m.found_item_name}" matched a lost report. Verification is underway before handover.`,
        relatedItemType: 'found',
        relatedItemId: m.found_item_id,
        relatedMatchId: m.id,
        isDemo: isDemo ? 1 : 0,
      });
    }

    notifyAllAdmins({
      type: 'admin_match_alert',
      title: `New High-Confidence Match #${topMatch.id}`,
      message: `Match #${topMatch.id} scored ${topMatch.overall_score}% (${topMatch.confidence_level}). Ownership verification initiated.`,
      relatedMatchId: topMatch.id,
    });

    executionTimeline.push(
      finishExecution({
        execId: notifExec.execId,
        startMs: notifExec.startMs,
        status: 'Completed',
        outputSummary: `Dispatched real-time alerts to claimant, finder, and campus administrators for Match #${topMatch.id}.`,
        outputPayload: { notified_matches: strongMatches.slice(0, 3).map((m) => m.id) },
        executionMode: 'realtime_sse',
      })
    );
  } else {
    const notifExec = startExecution({
      workflowRunId,
      agentKey: 'notification_recovery',
      agentName: 'Notification & Recovery Agent',
      assignedTask: `Confirm report registration & monitoring for ${itemType} item #${itemId}`,
      triggerEvent,
      itemType,
      itemId,
      inputSummary: 'No immediate match found',
      isDemo,
    });

    createNotification({
      userId: item.user_id,
      type: 'report_registered',
      title: `${itemType === 'lost' ? 'Lost' : 'Found'} Report Active`,
      message: `Your report "${item.item_name}" has been analyzed by our AI agents and is actively monitored for matches.`,
      relatedItemType: itemType,
      relatedItemId: itemId,
      isDemo: isDemo ? 1 : 0,
    });

    executionTimeline.push(
      finishExecution({
        execId: notifExec.execId,
        startMs: notifExec.startMs,
        status: 'Completed',
        outputSummary: `Registered active monitoring alert for user #${item.user_id}.`,
        executionMode: 'realtime_sse',
      })
    );
  }

  broadcastRealtimeEvent('stats_updated', { item_type: itemType, item_id: itemId });
  if (strongMatches.length > 0) {
    broadcastRealtimeEvent('match_updated', {
      workflow_run_id: workflowRunId,
      top_match_id: strongMatches[0].id,
      count: strongMatches.length,
    });
  }

  return {
    workflow_run_id: workflowRunId,
    image_analysis: imageAnalysis,
    structured_profile: profile,
    matches,
    executions: executionTimeline,
  };
}
