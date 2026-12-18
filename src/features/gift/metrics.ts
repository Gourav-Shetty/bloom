import type { BloomClient } from '../../lib/supabase'

/** The interaction metrics the record_gift_metric RPC accepts. */
export type GiftMetric = 'music' | 'reveal' | 'replay' | 'scratch'

/**
 * Records one gift interaction through the record_gift_metric RPC.
 *
 * Metrics are fire-and-forget analytics: a failure is logged and never
 * surfaces to the recipient or interrupts the experience.
 */
export async function recordMetric(
  client: BloomClient,
  giftId: string,
  metric: GiftMetric,
): Promise<void> {
  try {
    const { error } = await client.rpc('record_gift_metric', { p_gift_id: giftId, p_metric: metric })
    if (error) {
      console.warn(`record_gift_metric(${metric}) failed:`, error)
    }
  } catch (err) {
    console.warn(`record_gift_metric(${metric}) failed:`, err)
  }
}
