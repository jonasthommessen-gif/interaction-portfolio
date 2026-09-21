import { useEffect, useMemo, useRef } from 'react'
import type { MotionParams } from './params'
import type { Dims, ModeContext } from './types'
import type { MotionModeId } from './types'
import type { MotionDerivedState } from '../state/types'
import { createMode } from './registry'
import { damp } from '../utils/lerp'

type Derived = MotionDerivedState

const DEFAULT_DPR_CAP = 1.5

export function MotionRenderer(props: {
  enabled: boolean
  mode: MotionModeId
  params: MotionParams
  seed: number
  derived: Derived
  /** Force canvas DPR (e.g. 2 for presentation capture). */
  pixelRatio?: number
}) {
  const { enabled, mode, params, seed, derived, pixelRatio } = props
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const rafRef = useRef<number | null>(null)
  const lastRef = useRef<number>(0)
  const modeRef = useRef<ReturnType<typeof createMode> | null>(null)
  const derivedRef = useRef<Derived>(derived)
  const paramsRef = useRef<MotionParams>(params)
  const enabledRef = useRef(enabled)
  const smoothParamsRef = useRef<MotionParams | null>(null)
  const dimsRef = useRef<Dims | null>(null)

  const modeInstance = useMemo(() => createMode(mode), [mode])

  useEffect(() => {
    derivedRef.current = derived
  }, [derived])

  useEffect(() => {
    paramsRef.current = params
  }, [params])

  useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const parent = canvas.parentElement
    if (!parent) return

    const ctx = canvas.getContext('2d')
    if (!ctx) return

    modeRef.current?.dispose?.()
    modeRef.current = modeInstance

    let pending = false
    let lastW = 0
    let lastH = 0
    let lastDpr = 0
    let modeInitialized = false
    let tabVisible = typeof document === 'undefined' || document.visibilityState === 'visible'

    const resolveDpr = () =>
      pixelRatio ?? Math.max(1, Math.min(DEFAULT_DPR_CAP, window.devicePixelRatio || 1))

    const updateDims = () => {
      if (pending) return
      pending = true
      requestAnimationFrame(() => {
        pending = false
        const rect = parent.getBoundingClientRect()
        const dpr = resolveDpr()
        const w = Math.max(1, Math.floor(rect.width))
        const h = Math.max(1, Math.floor(rect.height))

        if (w === lastW && h === lastH && dpr === lastDpr && dimsRef.current) return
        lastW = w
        lastH = h
        lastDpr = dpr

        canvas.width = Math.floor(w * dpr)
        canvas.height = Math.floor(h * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
        dimsRef.current = { w, h, dpr }

        if (!modeInitialized) {
          modeInstance.init(ctx, dimsRef.current, seed)
          modeInitialized = true
        }
      })
    }

    updateDims()

    const ro = new ResizeObserver(() => updateDims())
    ro.observe(parent)

    const modeCtx: ModeContext = { now: performance.now() }

    const tick = (t: number) => {
      if (!tabVisible) {
        rafRef.current = null
        return
      }

      rafRef.current = requestAnimationFrame(tick)
      const dims = dimsRef.current
      if (!dims) return

      const dt = Math.min(0.05, (t - (lastRef.current || t)) / 1000)
      lastRef.current = t

      if (!smoothParamsRef.current) {
        smoothParamsRef.current = { ...paramsRef.current }
      } else {
        const p = smoothParamsRef.current
        const targetP = paramsRef.current
        ;(Object.keys(targetP) as Array<keyof MotionParams>).forEach((k) => {
          p[k] = damp(p[k], targetP[k], 10, dt)
        })
      }

      const smoothParams = smoothParamsRef.current
      if (!smoothParams) return

      modeCtx.now = t

      if (!enabledRef.current) {
        ctx.clearRect(0, 0, dims.w, dims.h)
        return
      }

      const liveDerived = derivedRef.current
      modeInstance.update(dt, smoothParams, liveDerived, modeCtx)
      modeInstance.render(ctx, dims, smoothParams, liveDerived, modeCtx)
    }

    const startLoop = () => {
      if (rafRef.current != null) return
      lastRef.current = 0
      rafRef.current = requestAnimationFrame(tick)
    }

    const onVisibility = () => {
      tabVisible = document.visibilityState === 'visible'
      if (tabVisible) startLoop()
      else if (rafRef.current != null) {
        cancelAnimationFrame(rafRef.current)
        rafRef.current = null
      }
    }

    document.addEventListener('visibilitychange', onVisibility)
    startLoop()

    return () => {
      document.removeEventListener('visibilitychange', onVisibility)
      ro.disconnect()
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
      rafRef.current = null
      modeRef.current?.dispose?.()
      modeRef.current = null
      smoothParamsRef.current = null
      modeInitialized = false
    }
  }, [modeInstance, seed, pixelRatio])

  return <canvas ref={canvasRef} className="motionCanvas" />
}
