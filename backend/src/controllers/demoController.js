import { getDb } from '../database/db.js';
import { signToken } from '../middleware/auth.js';
import { orchestrateItemReportWorkflow } from '../agents/orchestrator.js';
import { isGeminiConfigured } from '../services/geminiService.js';

export function getDemoInfo(_req, res) {
  res.json({
    gemini_configured: isGeminiConfigured(),
    accounts: [
      {
        label: 'Demo Student (Maya Lin — Lost ID Card)',
        email: 'maya.lin@campus.edu',
        role: 'student',
      },
      {
        label: 'Demo Student (Liam Patel — Lost AirPods / Found ID)',
        email: 'liam.patel@campus.edu',
        role: 'student',
      },
      {
        label: 'Demo Student (Sofia Alvarez — Lost Backpack)',
        email: 'sofia.alvarez@campus.edu',
        role: 'student',
      },
      {
        label: 'Demo Campus Administrator (Dr. Elena Vance)',
        email: 'admin@campusdetective.edu',
        role: 'admin',
      },
    ],
    scenarios: [
      {
        id: 'scenario-id-card',
        title: 'Scenario 1: Lost Student ID Card ↔ Found ID Card',
        category: 'Identity Cards',
        summary: 'Metro University ID on royal blue lanyard lost in Engineering Hall 2nd Floor and found in Stairwell B.',
      },
      {
        id: 'scenario-earbuds',
        title: 'Scenario 2: Lost Wireless Earbuds ↔ Found Earbuds Case',
        category: 'Electronics',
        summary: 'White AirPods Pro case with engraved initials and blue triangle sticker lost in Central Library.',
      },
      {
        id: 'scenario-backpack',
        title: 'Scenario 3: Lost Navy Backpack ↔ Found Laptop Backpack',
        category: 'Bags',
        summary: 'Navy Herschel backpack with gold enamel pin and sketchbook left in Student Union Cafeteria.',
      },
    ],
  });
}

export function demoLogin(req, res) {
  const db = getDb();
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'Demo account email is required' });

  const userRow = db
    .prepare(
      `SELECT id, full_name, email, student_id, department, phone_number, role, is_demo, created_at
       FROM users WHERE email = ? AND is_demo = 1`
    )
    .get(String(email).toLowerCase());

  if (!userRow) return res.status(404).json({ error: 'Demo account not found' });

  const token = signToken(userRow);
  res.json({ user: userRow, token });
}

const LIVE_DEMO_TEMPLATES = [
  {
    lost: {
      item_name: 'Silver MacBook Pro 67W USB-C Charger',
      category: 'Electronics',
      description: 'White Apple 67W USB-C power adapter with braided white cable and green electrical tape near plug.',
      lost_datetime: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
      last_known_location: 'Central Library 2nd Floor Outlet Table',
      distinctive_features: 'Green tape wrap near USB-C tip, initials ML in fine marker',
      private_verification_notes: 'Green tape strip near connector, ML written on side',
      image_path: '/uploads/demo-earbuds-lost.svg',
    },
    found: {
      item_name: 'White Apple USB-C Laptop Power Adapter',
      category: 'Electronics',
      description: 'Found white Apple laptop charger with braided USB-C cable plugged in near library study desks.',
      found_datetime: new Date(Date.now() - 1 * 3600 * 1000).toISOString(),
      found_location: 'Central Library 2nd Floor Study Table',
      distinctive_characteristics: 'White Apple brick with green tape mark on cable',
      private_identifying_details: 'Green tape wrap near USB-C tip, small ML initials on brick',
      image_path: '/uploads/demo-earbuds-found.svg',
    },
  },
  {
    lost: {
      item_name: 'Black Leather Bifold Campus Wallet',
      category: 'Wallets and Money',
      description: 'Slim black leather wallet containing transit card and library pass, dropped near Student Union.',
      lost_datetime: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      last_known_location: 'Student Union Coffee Counter',
      distinctive_features: 'Silver corner clip, metro transit card inside',
      private_verification_notes: 'Silver money clip corner, green transit card and coffee punch card',
      image_path: '/uploads/demo-backpack-lost.svg',
    },
    found: {
      item_name: 'Black Leather Wallet with Transit Card',
      category: 'Wallets and Money',
      description: 'Found a slim black leather bifold wallet by the Student Union cafe seating.',
      found_datetime: new Date(Date.now() - 1.5 * 3600 * 1000).toISOString(),
      found_location: 'Student Union Cafe Seating',
      distinctive_characteristics: 'Black leather bifold with metallic corner',
      private_identifying_details: 'Silver clip, green metro transit pass, coffee stamp card',
      image_path: '/uploads/demo-backpack-found.svg',
    },
  },
];

let demoCounter = 0;

export async function runLiveAiDemo(_req, res, next) {
  try {
    const db = getDb();
    const template = LIVE_DEMO_TEMPLATES[demoCounter % LIVE_DEMO_TEMPLATES.length];
    demoCounter += 1;

    const studentA = db.prepare("SELECT id FROM users WHERE email = 'maya.lin@campus.edu'").get();
    const studentB = db.prepare("SELECT id FROM users WHERE email = 'liam.patel@campus.edu'").get();
    if (!studentA || !studentB) {
      return res.status(500).json({ error: 'Demo users are not initialized.' });
    }

    const foundRes = db
      .prepare(
        `INSERT INTO found_items (
          user_id, item_name, category, description, found_datetime, found_location,
          image_path, distinctive_characteristics, private_identifying_details, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)`
      )
      .run(
        studentB.id,
        template.found.item_name,
        template.found.category,
        template.found.description,
        template.found.found_datetime,
        template.found.found_location,
        template.found.image_path,
        template.found.distinctive_characteristics,
        template.found.private_identifying_details
      );

    const foundId = Number(foundRes.lastInsertRowid);
    const foundWorkflow = await orchestrateItemReportWorkflow({
      itemType: 'found',
      itemId: foundId,
      isDemo: true,
    });

    const lostRes = db
      .prepare(
        `INSERT INTO lost_items (
          user_id, item_name, category, description, lost_datetime, last_known_location,
          image_path, distinctive_features, private_verification_notes, reward_info, status, is_demo
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Demo Case', 'open', 1)`
      )
      .run(
        studentA.id,
        template.lost.item_name,
        template.lost.category,
        template.lost.description,
        template.lost.lost_datetime,
        template.lost.last_known_location,
        template.lost.image_path,
        template.lost.distinctive_features,
        template.lost.private_verification_notes
      );

    const lostId = Number(lostRes.lastInsertRowid);
    const lostWorkflow = await orchestrateItemReportWorkflow({
      itemType: 'lost',
      itemId: lostId,
      isDemo: true,
    });

    res.json({
      gemini_configured: isGeminiConfigured(),
      mode_label: isGeminiConfigured()
        ? 'Live Gemini AI Mode'
        : 'Fallback Metadata Demonstration Mode (GEMINI_API_KEY not configured)',
      lost_item_id: lostId,
      found_item_id: foundId,
      found_workflow: foundWorkflow,
      lost_workflow: lostWorkflow,
    });
  } catch (err) {
    next(err);
  }
}
