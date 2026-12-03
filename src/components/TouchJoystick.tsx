import React, { useRef, useState } from 'react';

interface TouchJoystickProps {
  joystickRef: React.MutableRefObject<{ x: number; y: number }>;
}

/**
 * Compact virtual thumb joystick for walking in First-Person Tourist Walk Mode on touch screens & phones.
 */
export const TouchJoystick: React.FC<TouchJoystickProps> = ({ joystickRef }) => {
  const padRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knobOffset, setKnobOffset] = useState<{ x: number; y: number }>({ x: 0, y: 0 });
  const maxRadius = 34;

  const updateStick = (clientX: number, clientY: number) => {
    const el = padRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > maxRadius) {
      dx = (dx / dist) * maxRadius;
      dy = (dy / dist) * maxRadius;
    }
    setKnobOffset({ x: dx, y: dy });
    // Screen Y down is negative forward, X right is positive strafe
    joystickRef.current.x = dx / maxRadius;
    joystickRef.current.y = -dy / maxRadius;
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnobOffset({ x: 0, y: 0 });
    joystickRef.current.x = 0;
    joystickRef.current.y = 0;
  };

  return (
    <div
      ref={padRef}
      onPointerDown={(e) => {
        e.stopPropagation();
        pointerIdRef.current = e.pointerId;
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // ignore
        }
        updateStick(e.clientX, e.clientY);
      }}
      onPointerMove={(e) => {
        if (pointerIdRef.current !== e.pointerId) return;
        e.stopPropagation();
        updateStick(e.clientX, e.clientY);
      }}
      onPointerUp={(e) => {
        if (pointerIdRef.current === e.pointerId) {
          e.stopPropagation();
          resetStick();
        }
      }}
      onPointerCancel={resetStick}
      className="fixed bottom-24 left-5 z-30 w-24 h-24 rounded-full bg-[#12161d]/75 border border-white/25 shadow-xl flex items-center justify-center touch-none select-none cursor-grab active:cursor-grabbing"
      aria-label="Virtual Walk Joystick"
    >
      <div className="w-12 h-12 rounded-full border border-white/15 pointer-events-none" />
      <div
        style={{
          transform: `translate3d(${knobOffset.x}px, ${knobOffset.y}px, 0)`,
        }}
        className="absolute w-10 h-10 rounded-full bg-[#129eb8] border-2 border-[#8be8fa] shadow-md pointer-events-none"
      />
    </div>
  );
};
