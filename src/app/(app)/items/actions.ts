'use server'

import { revalidatePath } from 'next/cache'
import { requireOnboardedBusiness } from '@/lib/auth'
import { prisma } from '@/lib/prisma'
import { itemSchema } from '@/lib/validators'
import { toPaise } from '@/lib/money'
import { zodFieldErrors, type ActionResult } from '@/lib/action-utils'

export async function saveItem(
  id: string | null,
  input: unknown,
): Promise<ActionResult<{ id: string }>> {
  const business = await requireOnboardedBusiness()
  const parsed = itemSchema.safeParse(input)
  if (!parsed.success) {
    return {
      ok: false,
      error: 'Please fix the highlighted fields.',
      fieldErrors: zodFieldErrors(parsed.error),
    }
  }
  const it = parsed.data
  const data = {
    name: it.name,
    description: it.description ?? null,
    hsnSacCode: it.hsnSacCode ?? null,
    unitPrice: toPaise(it.unitPrice),
    unit: it.unit,
    taxRatePct: it.taxRatePct,
    isService: it.isService,
  }

  let saved
  if (id) {
    const owned = await prisma.item.findFirst({
      where: { id, businessId: business.id },
      select: { id: true },
    })
    if (!owned) return { ok: false, error: 'Item not found.' }
    saved = await prisma.item.update({ where: { id }, data })
  } else {
    saved = await prisma.item.create({
      data: { ...data, businessId: business.id },
    })
  }

  revalidatePath('/items')
  return { ok: true, data: { id: saved.id } }
}

export async function deleteItem(id: string): Promise<ActionResult> {
  const business = await requireOnboardedBusiness()
  const owned = await prisma.item.findFirst({
    where: { id, businessId: business.id },
    select: { id: true },
  })
  if (!owned) return { ok: false, error: 'Item not found.' }
  // Line items snapshot their data, so deleting a catalog item is safe.
  await prisma.item.delete({ where: { id } })
  revalidatePath('/items')
  return { ok: true }
}
