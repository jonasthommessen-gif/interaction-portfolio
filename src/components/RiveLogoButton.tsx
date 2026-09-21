import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  StateMachineInputType,
  useRive,
  type StateMachineInput,
} from '@rive-app/react-canvas'
import { useIdleTimer } from '../hooks/useIdleTimer'
import styles from './RiveLogoButton.module.css'

const RIVE_SRC = `${import.meta.env.BASE_URL}rive/White.logo.mascot.riv`
const STATE_MACHINE = 'Logo_State Machine'
const RARE_IDLE_INDEX_INPUT = 'RareidleIndex'

type RiveLogoButtonProps = {
  invert?: boolean
  contracted?: boolean
  /** When true, reserve space but do not mount Rive (avoids dual Rive during splash). */
  deferred?: boolean
}

function LogoShell({
  invert,
  contracted,
  children,
}: {
  invert: boolean
  contracted: boolean
  children?: React.ReactNode
}) {
  return (
    <span
      className={`${styles.logo} ${contracted ? styles.logoContracted : styles.logoInPill} ${invert ? styles.logoInverted : ''}`}
      aria-hidden="true"
    >
      <span className={styles.logoInner}>{children}</span>
    </span>
  )
}

/**
 * Rive-powered logo.
 *
 * Note: This component is rendered *inside* a <NavLink> (see Navbar), so it
 * must NOT render an interactive element like <button>.
 */
export function RiveLogoButton({
  invert = false,
  contracted = false,
  deferred = false,
}: RiveLogoButtonProps) {
  if (deferred) {
    return <LogoShell invert={invert} contracted={contracted} />
  }
  return <RiveLogoButtonActive invert={invert} contracted={contracted} />
}

function RiveLogoButtonActive({
  invert,
  contracted,
}: {
  invert: boolean
  contracted: boolean
}) {
  const { rive, RiveComponent } = useRive({
    src: RIVE_SRC,
    stateMachines: STATE_MACHINE,
    autoplay: true,
    onLoad: () => {
      if (import.meta.env.DEV) console.debug('[RiveLogoButton] Rive animation loaded')
    },
    onLoadError: (err) => {
      console.error('[RiveLogoButton] Rive load error', err)
    },
  })

  const normalize = useMemo(
    () => (name: string) => name.replace(/[\s_-]+/g, '').toLowerCase(),
    [],
  )

  const [rareIdleIndexInput, setRareIdleIndexInput] =
    useState<StateMachineInput | null>(null)
  const [rareIdleTriggerInput, setRareIdleTriggerInput] =
    useState<StateMachineInput | null>(null)

  useEffect(() => {
    if (!rive) return

    const inputs = rive.stateMachineInputs(STATE_MACHINE)
    const wanted = normalize(RARE_IDLE_INDEX_INPUT)

    const numberInput =
      inputs.find(
        (input) =>
          input.type === StateMachineInputType.Number &&
          normalize(input.name) === wanted,
      ) ??
      inputs.find((input) => input.type === StateMachineInputType.Number) ??
      null

    const triggerInput =
      inputs.find((input) => input.type === StateMachineInputType.Trigger) ?? null

    setRareIdleIndexInput(numberInput)
    setRareIdleTriggerInput(triggerInput)

    if (import.meta.env.DEV) {
      const typeLabel = (t: StateMachineInputType) => StateMachineInputType[t]

      console.groupCollapsed('[RiveLogoButton] State machine inputs')
      console.info('available state machines:', rive.stateMachineNames)
      console.info('requested state machine:', STATE_MACHINE)
      console.table(
        inputs.map((i) => ({
          name: i.name,
          type: typeLabel(i.type),
          value: i.value,
        })),
      )
      if (!numberInput) {
        console.warn(
          'No number input found for RareidleIndex (or fallback to first number input).',
        )
      }
      if (!triggerInput) {
        console.warn('No trigger input found (cannot fire rare idles).')
      }
      console.groupEnd()
    }
  }, [normalize, rive])

  const isReady = Boolean(rive && rareIdleIndexInput && rareIdleTriggerInput)

  const fireRareIdle = useCallback(() => {
    if (!rareIdleIndexInput || !rareIdleTriggerInput) return

    const randomIndex = Math.floor(Math.random() * 3) + 1

    if (import.meta.env.DEV) {
      console.debug('[RiveLogoButton] firing rare idle', { randomIndex })
    }

    // eslint-disable-next-line react-hooks/immutability
    rareIdleIndexInput.value = randomIndex
    rareIdleTriggerInput.fire()
  }, [rareIdleIndexInput, rareIdleTriggerInput])

  useIdleTimer({ timeoutMs: 6_000, onIdle: fireRareIdle, enabled: isReady })

  return (
    <LogoShell invert={invert} contracted={contracted}>
      <RiveComponent className={styles.canvas} />
    </LogoShell>
  )
}
