/**
 * Stackt Digital — Interactive Hold Page
 * Framer Code Component
 *
 * Animation sequence:
 *   1. Chunky TV static fills the screen (1.6 s)
 *   2. Static fades out → content fades up
 *   3. Building-block progress bar loops continuously
 *
 * Waitlist submissions create a ClickUp task in the configured list.
 * Add your ClickUp API token via the Framer property panel.
 */

import { useEffect, useRef, useState, useCallback } from "react"
import { addPropertyControls, ControlType } from "framer"

// ─── Stackt icon (three stacked layer cards) ─────────────────────────────────

const StacktIconSVG = ({ size = 36, color = "#ffffff", opacity = 1 }) => (
    <svg
        width={size}
        height={size}
        viewBox="0 0 48 48"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        style={{ opacity }}
    >
        {/* Bottom layer */}
        <rect x="6" y="30" width="36" height="10" rx="2.5" fill={color} opacity={0.35} />
        {/* Middle layer */}
        <rect x="6" y="19" width="36" height="10" rx="2.5" fill={color} opacity={0.65} />
        {/* Top layer */}
        <rect x="6" y="8"  width="36" height="10" rx="2.5" fill={color} />
    </svg>
)

// Cursor SVG encoded as a data URI
const CURSOR_SVG = `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='36' viewBox='0 0 48 48' fill='none'><rect x='6' y='30' width='36' height='10' rx='2.5' fill='white' opacity='0.35'/><rect x='6' y='19' width='36' height='10' rx='2.5' fill='white' opacity='0.65'/><rect x='6' y='8' width='36' height='10' rx='2.5' fill='white'/></svg>`
const CURSOR_URI = `url("data:image/svg+xml,${encodeURIComponent(CURSOR_SVG)}") 18 18, auto`

// ─── Constants ────────────────────────────────────────────────────────────────

const STATIC_DURATION = 1600   // ms of full static
const FADE_DURATION   = 600    // ms of static→content cross-fade
const BLOCK_COUNT     = 22
const BLOCK_STEP_MS   = 95     // ms per block advance
const BLOCK_PAUSE_MS  = 600    // ms pause when full before reset

const ACCENT   = "#F5A623"   // Stackt amber
const BG       = "#080808"
const SURFACE  = "#111111"
const BORDER   = "rgba(255,255,255,0.08)"
const TEXT_PRI = "#FFFFFF"
const TEXT_SEC = "rgba(255,255,255,0.45)"
const MONO     = `"IBM Plex Mono", "Courier New", monospace`
const SANS     = `"Inter", "Helvetica Neue", Arial, sans-serif`

// ─── Static-noise canvas ─────────────────────────────────────────────────────

function StaticCanvas({ opacity }) {
    const canvasRef = useRef(null)
    const rafRef    = useRef(null)

    useEffect(() => {
        const canvas = canvasRef.current
        if (!canvas) return
        const ctx = canvas.getContext("2d")

        const SCALE = 4 // chunky pixels

        const resize = () => {
            canvas.width  = Math.ceil(window.innerWidth  / SCALE)
            canvas.height = Math.ceil(window.innerHeight / SCALE)
        }

        resize()
        window.addEventListener("resize", resize)

        const draw = () => {
            const { width, height } = canvas
            const img = ctx.createImageData(width, height)
            const data = img.data
            for (let i = 0; i < data.length; i += 4) {
                const v = (Math.random() * 200 + 20) | 0
                data[i]     = v
                data[i + 1] = v
                data[i + 2] = v
                data[i + 3] = 255
            }
            ctx.putImageData(img, 0, 0)
            rafRef.current = requestAnimationFrame(draw)
        }

        draw()
        return () => {
            cancelAnimationFrame(rafRef.current)
            window.removeEventListener("resize", resize)
        }
    }, [])

    return (
        <canvas
            ref={canvasRef}
            style={{
                position : "absolute",
                inset     : 0,
                width     : "100%",
                height    : "100%",
                imageRendering : "pixelated",
                opacity,
                transition: `opacity ${FADE_DURATION}ms ease`,
                pointerEvents: "none",
                zIndex: 10,
            }}
        />
    )
}

// ─── Building-block progress bar ─────────────────────────────────────────────

function BlockLoader() {
    const [filled, setFilled] = useState(0)
    const timerRef = useRef(null)

    const advance = useCallback(() => {
        setFilled(prev => {
            if (prev >= BLOCK_COUNT) {
                timerRef.current = setTimeout(() => {
                    setFilled(0)
                    timerRef.current = setTimeout(advance, BLOCK_STEP_MS)
                }, BLOCK_PAUSE_MS)
                return prev
            }
            timerRef.current = setTimeout(advance, BLOCK_STEP_MS)
            return prev + 1
        })
    }, [])

    useEffect(() => {
        timerRef.current = setTimeout(advance, 400)
        return () => clearTimeout(timerRef.current)
    }, [advance])

    return (
        <div style={{
            display: "flex",
            gap: 4,
            alignItems: "center",
            justifyContent: "center",
        }}>
            {Array.from({ length: BLOCK_COUNT }).map((_, i) => (
                <div
                    key={i}
                    style={{
                        width : 12,
                        height: 12,
                        borderRadius: 2,
                        background: i < filled ? ACCENT : "rgba(255,255,255,0.1)",
                        transition : "background 80ms ease",
                        flexShrink: 0,
                    }}
                />
            ))}
        </div>
    )
}

// ─── Waitlist form ────────────────────────────────────────────────────────────

function WaitlistForm({ clickupListId, clickupApiKey, buttonLabel }) {
    const [email,    setEmail]    = useState("")
    const [status,   setStatus]   = useState("idle") // idle | loading | success | error
    const [message,  setMessage]  = useState("")

    const handleSubmit = async (e) => {
        e.preventDefault()
        if (!email.trim()) return

        setStatus("loading")
        setMessage("")

        try {
            if (!clickupApiKey) {
                throw new Error("ClickUp API key not set — add it in the Framer property panel.")
            }

            const res = await fetch(
                `https://api.clickup.com/api/v2/list/${clickupListId}/task`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: clickupApiKey,
                    },
                    body: JSON.stringify({
                        name: email.trim(),
                        description: `Waitlist signup: ${email.trim()}`,
                        status: "Open",
                        custom_fields: [],
                    }),
                }
            )

            if (!res.ok) {
                const err = await res.json().catch(() => ({}))
                throw new Error(err.err || `Error ${res.status}`)
            }

            setStatus("success")
            setEmail("")
            setMessage("You're on the list. We'll be in touch.")
        } catch (err) {
            setStatus("error")
            setMessage(err.message || "Something went wrong. Try again.")
        }
    }

    return (
        <form
            onSubmit={handleSubmit}
            style={{
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 12,
                width: "100%",
                maxWidth: 420,
            }}
        >
            <div style={{
                display: "flex",
                width: "100%",
                gap: 0,
                borderRadius: 8,
                overflow: "hidden",
                border: `1px solid ${status === "error" ? "#e05252" : BORDER}`,
                background: SURFACE,
                transition: "border-color 200ms",
            }}>
                <input
                    type="email"
                    required
                    placeholder="your@email.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    disabled={status === "loading" || status === "success"}
                    style={{
                        flex: 1,
                        padding: "13px 16px",
                        background: "transparent",
                        border: "none",
                        outline: "none",
                        color: TEXT_PRI,
                        fontSize: 14,
                        fontFamily: SANS,
                        letterSpacing: "0.01em",
                    }}
                />
                <button
                    type="submit"
                    disabled={status === "loading" || status === "success"}
                    style={{
                        padding: "13px 22px",
                        background: status === "success" ? "#2a7a4b" : ACCENT,
                        color: "#000",
                        border: "none",
                        fontFamily: SANS,
                        fontSize: 13,
                        fontWeight: 700,
                        letterSpacing: "0.04em",
                        cursor: status === "loading" || status === "success" ? "default" : "inherit",
                        transition: "background 200ms",
                        whiteSpace: "nowrap",
                        flexShrink: 0,
                    }}
                >
                    {status === "loading" ? "..." : status === "success" ? "✓ Joined" : buttonLabel}
                </button>
            </div>

            {message && (
                <p style={{
                    margin: 0,
                    fontSize: 13,
                    fontFamily: SANS,
                    color: status === "error" ? "#e05252" : "rgba(255,255,255,0.5)",
                    textAlign: "center",
                }}>
                    {message}
                </p>
            )}
        </form>
    )
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function HoldPage({
    headline,
    subline,
    buttonLabel,
    clickupListId,
    clickupApiKey,
}) {
    // Phase: "static" → "reveal" → "visible"
    const [phase, setPhase] = useState("static")

    useEffect(() => {
        const t1 = setTimeout(() => setPhase("reveal"),  STATIC_DURATION)
        const t2 = setTimeout(() => setPhase("visible"), STATIC_DURATION + FADE_DURATION)
        return () => { clearTimeout(t1); clearTimeout(t2) }
    }, [])

    const staticOpacity  = phase === "static"  ? 1 : 0
    const contentOpacity = phase === "visible" ? 1 : 0

    return (
        <div style={{
            position: "relative",
            width: "100%",
            height: "100%",
            minHeight: "100vh",
            background: BG,
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            overflow: "hidden",
            cursor: CURSOR_URI,
            fontFamily: SANS,
        }}>
            {/* ── Static noise layer ── */}
            <StaticCanvas opacity={staticOpacity} />

            {/* ── Subtle grid overlay ── */}
            <div style={{
                position: "absolute",
                inset: 0,
                backgroundImage: `
                    linear-gradient(rgba(255,255,255,0.025) 1px, transparent 1px),
                    linear-gradient(90deg, rgba(255,255,255,0.025) 1px, transparent 1px)
                `,
                backgroundSize: "48px 48px",
                pointerEvents: "none",
                zIndex: 1,
            }} />

            {/* ── Radial vignette ── */}
            <div style={{
                position: "absolute",
                inset: 0,
                background: "radial-gradient(ellipse 70% 70% at 50% 50%, transparent 30%, rgba(0,0,0,0.7) 100%)",
                pointerEvents: "none",
                zIndex: 2,
            }} />

            {/* ── Content ── */}
            <div style={{
                position: "relative",
                zIndex: 3,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 40,
                padding: "48px 24px",
                opacity: contentOpacity,
                transform: contentOpacity === 1 ? "translateY(0)" : "translateY(18px)",
                transition: `opacity ${FADE_DURATION}ms ease, transform ${FADE_DURATION}ms ease`,
                width: "100%",
                maxWidth: 600,
                textAlign: "center",
            }}>

                {/* Logo */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 12 }}>
                    <StacktIconSVG size={52} color={ACCENT} />
                    <span style={{
                        fontFamily: MONO,
                        fontSize: 11,
                        letterSpacing: "0.25em",
                        color: ACCENT,
                        textTransform: "uppercase",
                    }}>
                        STACKT DIGITAL
                    </span>
                </div>

                {/* Divider */}
                <div style={{ width: 40, height: 1, background: BORDER }} />

                {/* Headline */}
                <div style={{ display: "flex", flexDirection: "column", gap: 14, alignItems: "center" }}>
                    <h1 style={{
                        margin: 0,
                        fontSize: "clamp(26px, 5vw, 44px)",
                        fontWeight: 700,
                        color: TEXT_PRI,
                        letterSpacing: "-0.02em",
                        lineHeight: 1.15,
                        fontFamily: SANS,
                    }}>
                        {headline}
                    </h1>
                    {subline && (
                        <p style={{
                            margin: 0,
                            fontSize: 16,
                            color: TEXT_SEC,
                            fontFamily: SANS,
                            maxWidth: 400,
                            lineHeight: 1.6,
                        }}>
                            {subline}
                        </p>
                    )}
                </div>

                {/* Building-block loader */}
                <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 }}>
                    <BlockLoader />
                    <span style={{
                        fontFamily: MONO,
                        fontSize: 10,
                        letterSpacing: "0.2em",
                        color: "rgba(255,255,255,0.2)",
                        textTransform: "uppercase",
                    }}>
                        LOADING
                    </span>
                </div>

                {/* Waitlist form */}
                <WaitlistForm
                    clickupListId={clickupListId}
                    clickupApiKey={clickupApiKey}
                    buttonLabel={buttonLabel}
                />

                {/* Footer */}
                <p style={{
                    margin: 0,
                    fontFamily: MONO,
                    fontSize: 10,
                    letterSpacing: "0.15em",
                    color: "rgba(255,255,255,0.15)",
                    textTransform: "uppercase",
                }}>
                    © {new Date().getFullYear()} Stackt Digital
                </p>
            </div>
        </div>
    )
}

// ─── Framer property controls ─────────────────────────────────────────────────

HoldPage.defaultProps = {
    headline      : "Your value stack is launching soon.",
    subline       : "We're building something worth waiting for.",
    buttonLabel   : "Join the waitlist",
    clickupListId : "901614241656",
    clickupApiKey : "",
}

addPropertyControls(HoldPage, {
    headline: {
        type : ControlType.String,
        title: "Headline",
        displayTextArea: true,
    },
    subline: {
        type : ControlType.String,
        title: "Subline",
        displayTextArea: true,
    },
    buttonLabel: {
        type : ControlType.String,
        title: "Button Label",
    },
    clickupListId: {
        type : ControlType.String,
        title: "ClickUp List ID",
    },
    clickupApiKey: {
        type : ControlType.String,
        title: "ClickUp API Key",
    },
})
