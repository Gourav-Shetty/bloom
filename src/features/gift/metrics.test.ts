import { afterEach, describe, expect, it, vi } from 'vitest'
import type { BloomClient } from '../../lib/supabase'
import { recordMetric } from './metrics'

function clientWithRpc(rpc: ReturnType<typeof vi.fn>): BloomClient {
  return { rpc } as unknown as BloomClient
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe('recordMetric', () => {
  it('calls record_gift_metric with the gift id and metric', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: null })

    await recordMetric(clientWithRpc(rpc), 'gift-1', 'scratch')

    expect(rpc).toHaveBeenCalledWith('record_gift_metric', { p_gift_id: 'gift-1', p_metric: 'scratch' })
  })

  it('never throws when the RPC rejects', async () => {
    const rpc = vi.fn().mockRejectedValue(new Error('network down'))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await expect(recordMetric(clientWithRpc(rpc), 'gift-1', 'music')).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalled()
  })

  it('never throws when the RPC resolves with an error', async () => {
    const rpc = vi.fn().mockResolvedValue({ data: null, error: { message: 'boom' } })
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})

    await expect(recordMetric(clientWithRpc(rpc), 'gift-1', 'replay')).resolves.toBeUndefined()
    expect(warn).toHaveBeenCalled()
  })
})
