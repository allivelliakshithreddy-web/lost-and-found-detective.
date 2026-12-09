import bcrypt from 'bcrypt';
import { getDb } from './db.js';
import { ensureDemoImages } from '../services/demoImages.js';
import { orchestrateItemReportWorkflow } from '../agents/orchestrator.js';
import { createNotification } from '../agents/notificationRecoveryAgent.js';

export async function seedDatabaseIfEmpty() {
  const db = getDb();
  ensureDemoImages();

  const existingUsers = db.prepare('SELECT COUNT(*) as count FROM users').get();
  if (existingUsers.count > 0) {
    return;
  }

  console.log('[Seed] Initializing Demo Mode accounts and realistic campus scenarios...');
  const passwordHash = await bcrypt.hash('Demo@1234', 10);
  const adminHash = await bcrypt.hash('Admin@1234', 10);

  const insertUser = db.prepare(
    `INSERT INTO users (full_name, email, password_hash, student_id, department, phone_number, role, is_demo)
     VALUES (?, ?, ?, ?, ?, ?, ?, 1)`
  );

  const adminId = Number(
    insertUser.run(
      'Dr. Elena Vance',
      'admin@campusdetective.edu',
      adminHash,
      'ADMIN-001',
      'Campus Security & Operations',
      '+1-555-0100',
      'admin'
    ).lastInsertRowid
  );

  const mayaId = Number(
    insertUser.run(
      'Maya Lin',
      'maya.lin@campus.edu',
      passwordHash,
      'STU-2026-4189',
      'Computer Science',
      '+1-555-0142',
      'student'
    ).lastInsertRowid
  );

  const liamId = Number(
    insertUser.run(
      'Liam Patel',
      'liam.patel@campus.edu',
      passwordHash,
      'STU-2026-7721',
      'Electrical Engineering',
      '+1-555-0188',
      'student'
    ).lastInsertRowid
  );

  const sofiaId = Number(
    insertUser.run(
      'Sofia Alvarez',
      'sofia.alvarez@campus.edu',
      passwordHash,
      'STU-2026-3094',
      'Architecture',
      '+1-555-0165',
      'student'
    ).lastInsertRowid
  );

  const noahId = Number(
    insertUser.run(
      'Noah Kim',
      'noah.kim@campus.edu',
      passwordHash,
      'STU-2026-5502',
      'Mechanical Engineering',
      '+1-555-0191',
      'student'
    ).lastInsertRowid
  );

  const insertLost = db.prepare(
    `INSERT INTO lost_items (
      user_id, item_name, category, description, lost_datetime, last_known_location,
      image_path, distinctive_features, private_verification_notes, reward_info, status, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)`
  );

  const insertFound = db.prepare(
    `INSERT INTO found_items (
      user_id, item_name, category, description, found_datetime, found_location,
      image_path, distinctive_characteristics, private_identifying_details, status, is_demo
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', 1)`
  );

  // SCENARIO 1: Student ID Card
  const lostIdCard = Number(
    insertLost.run(
      mayaId,
      'Metro University Student ID Card',
      'Identity Cards',
      'Blue and white laminated university student ID card on a royal blue neck lanyard. Dropped while leaving the computer science building.',
      '2026-12-08T09:15:00',
      'Engineering Hall 2nd Floor Corridor',
      '/uploads/demo-id-lost.svg',
      'Royal blue lanyard with silver clasp, small purple holographic sticker on back',
      'Department Computer Science, ID ends in 4189, purple star sticker on back',
      'Coffee voucher ($10)'
    ).lastInsertRowid
  );

  const foundIdCard = Number(
    insertFound.run(
      liamId,
      'University Student ID Card in Blue Lanyard',
      'Identity Cards',
      'Found a laminated campus student ID card attached to a blue lanyard near the Engineering stairs.',
      '2026-12-08T10:05:00',
      'Engineering Hall Stairwell B',
      '/uploads/demo-id-found.svg',
      'Blue lanyard, laminated card with gold chip',
      'Computer Science department, purple holographic star sticker on back, ends with 4189',
    ).lastInsertRowid
  );

  // SCENARIO 2: Wireless Earbuds
  const lostEarbuds = Number(
    insertLost.run(
      liamId,
      'Apple AirPods Pro Wireless Earbuds',
      'Electronics',
      'White wireless earbuds in compact charging case with protective silicone cover. Left on study desk.',
      '2026-12-08T14:20:00',
      'Central Library 3rd Floor Quiet Study Area',
      '/uploads/demo-earbuds-lost.svg',
      'Matte white charging case, tiny blue triangle sticker inside lid',
      'Engraved initials LP inside lid, blue triangle sticker, 2nd gen USB-C case',
      'Grateful thank you + $15 reward'
    ).lastInsertRowid
  );

  const foundEarbuds = Number(
    insertFound.run(
      sofiaId,
      'White Wireless Earbuds Charging Case',
      'Electronics',
      'Found a white wireless earbuds charging case on a desk in the library quiet reading room.',
      '2026-12-08T15:10:00',
      'Central Library Reading Room Desk 14',
      '/uploads/demo-earbuds-found.svg',
      'White charging case with silicone sleeve',
      'Initials LP engraved, small blue triangle sticker inside hinge, USB-C port',
    ).lastInsertRowid
  );

  // SCENARIO 3: Navy Backpack
  const lostBackpack = Number(
    insertLost.run(
      sofiaId,
      'Navy Blue Herschel Campus Backpack',
      'Bags',
      'Navy blue fabric laptop backpack with front zippered pocket, gold enamel pin, and sketchbook inside.',
      '2026-12-07T16:45:00',
      'Student Union Cafeteria Lounge',
      '/uploads/demo-backpack-lost.svg',
      'Gold sun enamel pin on upper flap, black wireless mouse in front pocket',
      'Contains spiral architecture sketchbook, black Logitech mouse, silver ruler',
      'Reward offered ($25)'
    ).lastInsertRowid
  );

  const foundBackpack = Number(
    insertFound.run(
      noahId,
      'Navy Blue Laptop Backpack',
      'Bags',
      'Navy blue backpack left under a booth in the Student Union food court area.',
      '2026-12-07T17:30:00',
      'Student Union Food Court Booth 6',
      '/uploads/demo-backpack-found.svg',
      'Navy canvas backpack with front zip pocket and gold pin',
      'Spiral sketchbook, black Logitech mouse, silver metal ruler inside front pocket',
    ).lastInsertRowid
  );

  // SCENARIO 4: Already Recovered Item (for showcase & analytics)
  const lostBottle = Number(
    insertLost.run(
      noahId,
      'Sky Blue HydroFlask Water Bottle',
      'Accessories',
      '32oz insulated sky blue stainless steel water bottle left after robotics lab.',
      '2026-12-04T11:00:00',
      'Robotics Lab Room 108',
      '/uploads/demo-bottle-recovered.svg',
      'White mountain decal on bottom, black loop cap',
      'Dented bottom rim, white mountain sticker',
      ''
    ).lastInsertRowid
  );

  const foundBottle = Number(
    insertFound.run(
      mayaId,
      'Blue Stainless Steel Insulated Bottle',
      'Accessories',
      'Found a blue insulated stainless steel bottle by the robotics workbench.',
      '2026-12-04T13:15:00',
      'Robotics Lab Workbench',
      '/uploads/demo-bottle-recovered.svg',
      'Blue metal bottle with black cap',
      'White mountain sticker and small dent on base',
    ).lastInsertRowid
  );

  // Run the real orchestrator on all seeded items so agent logs, image analyses, and matches are genuinely populated!
  await orchestrateItemReportWorkflow({ itemType: 'found', itemId: foundIdCard, isDemo: true });
  await orchestrateItemReportWorkflow({ itemType: 'lost', itemId: lostIdCard, isDemo: true });

  await orchestrateItemReportWorkflow({ itemType: 'found', itemId: foundEarbuds, isDemo: true });
  await orchestrateItemReportWorkflow({ itemType: 'lost', itemId: lostEarbuds, isDemo: true });

  await orchestrateItemReportWorkflow({ itemType: 'found', itemId: foundBackpack, isDemo: true });
  await orchestrateItemReportWorkflow({ itemType: 'lost', itemId: lostBackpack, isDemo: true });

  await orchestrateItemReportWorkflow({ itemType: 'found', itemId: foundBottle, isDemo: true });
  const bottleResult = await orchestrateItemReportWorkflow({ itemType: 'lost', itemId: lostBottle, isDemo: true });

  // Mark Scenario 4 (Water Bottle) as fully recovered for Recently Recovered Showcase & Analytics
  const bottleMatch = bottleResult.matches[0];
  if (bottleMatch) {
    db.prepare("UPDATE potential_matches SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(bottleMatch.id);
    db.prepare("UPDATE lost_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(lostBottle);
    db.prepare("UPDATE found_items SET status = 'recovered', updated_at = datetime('now') WHERE id = ?").run(foundBottle);

    db.prepare(
      `INSERT INTO recovery_records (
        match_id, lost_item_id, found_item_id, claimant_user_id, finder_user_id,
        approved_by_admin_id, handover_location, handover_notes, audit_trail, status, is_demo, recovered_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'recovered', 1, datetime('now'))`
    ).run(
      bottleMatch.id,
      lostBottle,
      foundBottle,
      noahId,
      mayaId,
      adminId,
      'Campus Security & Lost-and-Found Desk (Student Union Room 104)',
      'Claimant verified mountain sticker & base dent. Supervised handover completed.',
      JSON.stringify([
        { timestamp: '2026-12-04T11:05:00Z', actor: 'Image Intelligence Agent', action: 'Analyzed uploaded photograph of Sky Blue HydroFlask.' },
        { timestamp: '2026-12-04T13:20:00Z', actor: 'Intelligent Matching Agent', action: 'Matched Lost #4 with Found #4 at 94% confidence.' },
        { timestamp: '2026-12-04T14:00:00Z', actor: 'Ownership Verification Agent', action: 'Claimant passed 3/3 private verification questions (95%).' },
        { timestamp: '2026-12-04T15:30:00Z', actor: 'Administrator (Dr. Elena Vance)', action: 'Approved supervised handover and marked item RECOVERED.' },
      ])
    );

    createNotification({
      userId: noahId,
      type: 'item_recovered',
      title: 'Item Recovered Successfully!',
      message: 'Your Sky Blue HydroFlask Water Bottle handover was approved and marked Recovered.',
      relatedItemType: 'lost',
      relatedItemId: lostBottle,
      relatedMatchId: bottleMatch.id,
      isDemo: 1,
    });
  }

  console.log('[Seed] Demo database seeded successfully.');
}
