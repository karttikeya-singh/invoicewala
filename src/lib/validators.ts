import { z } from 'zod'

// Treat empty form strings as "not provided" for optional fields.
const optionalString = z
  .string()
  .trim()
  .optional()
  .transform((v) => (v === '' ? undefined : v))

const GSTIN_REGEX =
  /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/
const PAN_REGEX = /^[A-Z]{5}[0-9]{4}[A-Z]{1}$/
const IFSC_REGEX = /^[A-Z]{4}0[A-Z0-9]{6}$/
const PINCODE_REGEX = /^[1-9][0-9]{5}$/

export const businessSchema = z.object({
  tradingName: z.string().trim().min(1, 'Trading name is required'),
  legalName: z.string().trim().min(1, 'Legal name is required'),
  businessType: z.enum([
    'SOLE_PROP',
    'PARTNERSHIP',
    'LLP',
    'PVT_LTD',
    'OPC',
    'HUF',
    'OTHER',
  ]),
  gstin: optionalString.refine(
    (v) => v === undefined || GSTIN_REGEX.test(v),
    'Invalid GSTIN (15 characters, e.g. 27ABCDE1234F1Z5)',
  ),
  pan: optionalString.refine(
    (v) => v === undefined || PAN_REGEX.test(v),
    'Invalid PAN (10 characters, e.g. ABCDE1234F)',
  ),
  addressLine1: z.string().trim().min(1, 'Address is required'),
  addressLine2: optionalString,
  city: z.string().trim().min(1, 'City is required'),
  stateCode: z.string().trim().min(1, 'State is required'),
  pincode: z
    .string()
    .trim()
    .regex(PINCODE_REGEX, 'Invalid 6-digit PIN code'),
  contactEmail: z.email('Invalid email'),
  contactPhone: optionalString,
  website: optionalString,
  invoicePrefix: z.string().trim().min(1).default('INV-'),
  defaultPaymentTermsDays: z.coerce.number().int().min(0).max(365).default(15),
  defaultNotes: optionalString,
  defaultTerms: optionalString,
}).superRefine((val, ctx) => {
  // Sole proprietors are identified by PAN; other entities must have a GSTIN.
  if (val.businessType === 'SOLE_PROP') {
    if (!val.pan) {
      ctx.addIssue({
        code: 'custom',
        path: ['pan'],
        message: 'PAN is required for a sole proprietorship',
      })
    }
  } else if (!val.gstin) {
    ctx.addIssue({
      code: 'custom',
      path: ['gstin'],
      message: 'GSTIN is required for this business type',
    })
  }
})

export const bankAccountSchema = z.object({
  accountHolderName: z.string().trim().min(1, 'Account holder name is required'),
  accountNumber: z
    .string()
    .trim()
    .regex(/^[0-9]{6,18}$/, 'Invalid account number'),
  ifsc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(IFSC_REGEX, 'Invalid IFSC (e.g. HDFC0001234)'),
  bankName: z.string().trim().min(1, 'Bank name is required'),
  branch: optionalString,
  accountType: optionalString,
  upiVpa: optionalString.refine(
    (v) => v === undefined || /^[\w.\-]{2,256}@[a-zA-Z]{2,64}$/.test(v),
    'Invalid UPI ID (e.g. name@okhdfcbank)',
  ),
})

export const onboardingSchema = z.object({
  business: businessSchema,
  bank: bankAccountSchema,
})

export const customerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required'),
  email: optionalString.refine(
    (v) => v === undefined || /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v),
    'Invalid email',
  ),
  phone: optionalString,
  billingAddressLine1: optionalString,
  billingAddressLine2: optionalString,
  billingCity: optionalString,
  billingStateCode: optionalString,
  billingPincode: optionalString,
  gstin: optionalString.refine(
    (v) => v === undefined || GSTIN_REGEX.test(v),
    'Invalid GSTIN',
  ),
  notes: optionalString,
})

export const itemSchema = z.object({
  name: z.string().trim().min(1, 'Item name is required'),
  description: optionalString,
  hsnSacCode: optionalString,
  unitPrice: z.coerce.number().min(0, 'Price must be 0 or more'), // in rupees
  unit: z.string().trim().min(1).default('pcs'),
  taxRatePct: z.coerce.number().min(0).max(28),
  isService: z.coerce.boolean().default(false),
})

export const invoiceLineSchema = z.object({
  itemId: optionalString,
  name: z.string().trim().min(1, 'Item name is required'),
  description: optionalString,
  hsnSac: optionalString,
  quantity: z.coerce.number().gt(0, 'Qty must be greater than 0'),
  unit: z.string().trim().min(1).default('pcs'),
  unitPrice: z.coerce.number().min(0, 'Price must be 0 or more'), // rupees
  discountPct: z.coerce.number().min(0).max(100).default(0),
  taxRatePct: z.coerce.number().min(0).max(28).default(18),
})

export const invoiceSchema = z.object({
  customerId: z.string().trim().min(1, 'Select a customer'),
  issueDate: z.string().trim().min(1, 'Issue date is required'),
  dueDate: z.string().trim().min(1, 'Due date is required'),
  placeOfSupplyStateCode: z.string().trim().min(1, 'Place of supply is required'),
  currency: z.string().trim().default('INR'),
  notes: optionalString,
  terms: optionalString,
  lineItems: z.array(invoiceLineSchema).min(1, 'Add at least one line item'),
})

export type BusinessInput = z.infer<typeof businessSchema>
export type BankAccountInput = z.infer<typeof bankAccountSchema>
export type CustomerInput = z.infer<typeof customerSchema>
export type ItemInput = z.infer<typeof itemSchema>
export type InvoiceInput = z.infer<typeof invoiceSchema>
export type InvoiceLineInput = z.infer<typeof invoiceLineSchema>
