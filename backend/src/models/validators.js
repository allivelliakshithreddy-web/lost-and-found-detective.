import { z } from 'zod';

export const ITEM_CATEGORIES = [
  'Electronics',
  'Identity Cards',
  'Wallets and Money',
  'Books and Stationery',
  'Bags',
  'Clothing',
  'Accessories',
  'Other',
];

export const registerSchema = z.object({
  full_name: z.string().trim().min(2, 'Full name is required').max(120),
  email: z.string().trim().email('Valid email address required').max(160),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  student_id: z.string().trim().min(3, 'Student ID is required').max(40),
  department: z.string().trim().min(2, 'Department is required').max(100),
  phone_number: z.string().trim().min(6, 'Phone number is required').max(30),
});

export const loginSchema = z.object({
  email: z.string().trim().email('Valid email address required'),
  password: z.string().min(1, 'Password is required'),
});

export const updateProfileSchema = z.object({
  full_name: z.string().trim().min(2).max(120).optional(),
  department: z.string().trim().min(2).max(100).optional(),
  phone_number: z.string().trim().min(6).max(30).optional(),
});

export const lostItemSchema = z.object({
  item_name: z.string().trim().min(2, 'Item name is required').max(140),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Detailed description (min 10 chars) is required').max(2000),
  lost_datetime: z.string().trim().min(4, 'Lost date and time is required').max(80),
  last_known_location: z.string().trim().min(2, 'Last known location is required').max(200),
  distinctive_features: z.string().trim().max(1000).optional().default(''),
  private_verification_notes: z.string().trim().max(1000).optional().default(''),
  reward_info: z.string().trim().max(250).optional().default(''),
});

export const foundItemSchema = z.object({
  item_name: z.string().trim().min(2, 'Item title is required').max(140),
  category: z.enum(ITEM_CATEGORIES),
  description: z.string().trim().min(10, 'Detailed description (min 10 chars) is required').max(2000),
  found_datetime: z.string().trim().min(4, 'Found date and time is required').max(80),
  found_location: z.string().trim().min(2, 'Found location is required').max(200),
  distinctive_characteristics: z.string().trim().max(1000).optional().default(''),
  private_identifying_details: z.string().trim().max(1000).optional().default(''),
});

export const verificationAnswersSchema = z.object({
  answers: z
    .array(
      z.object({
        question_id: z.number().int().positive(),
        answer: z.string().trim().min(1, 'Answer cannot be empty').max(500),
      })
    )
    .min(1),
});

export const weightsSchema = z
  .object({
    image: z.number().min(0).max(1),
    description: z.number().min(0).max(1),
    category: z.number().min(0).max(1),
    location: z.number().min(0).max(1),
    time: z.number().min(0).max(1),
  })
  .refine(
    (w) => Math.abs(w.image + w.description + w.category + w.location + w.time - 1) < 0.02,
    { message: 'Weights must sum to approximately 1.0 (100%).' }
  );

export const handoverMessageSchema = z.object({
  message: z.string().trim().min(1, 'Message cannot be empty').max(800),
});

export const adminItemStatusSchema = z.object({
  status: z.enum(['open', 'matched', 'verification_pending', 'recovered', 'closed', 'flagged']),
  flag_reason: z.string().trim().max(300).optional(),
});

export function validateBody(schema) {
  return (req, res, next) => {
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      const issues = parsed.error.issues.map((i) => `${i.path.join('.') || 'field'}: ${i.message}`);
      return res.status(400).json({ error: issues[0], details: issues });
    }
    req.validated = parsed.data;
    next();
  };
}
