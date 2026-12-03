import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Compass,
  Footprints,
  Map as MapIcon,
  MapPin,
  Moon,
  Sun,
  Sunset,
  X,
} from 'lucide-react';
import {
  CAMERA_PRESETS,
  CameraPresetId,
  HERITAGE_PINS,
  HeritagePin,
  Lang,
  LightingMode,
  UI_COPY,
} from './data/mugTepaData';
import { CameraTargetRequest, MugTepaCanvas } from './scene/MugTepaCanvas';
import { MapsAndGroundingDrawer } from './components/MapsAndGroundingDrawer';
import { TouchJoystick } from './components/TouchJoystick';

export default function App() {
  const [lang, setLang] = useState<Lang>('ru');
  const [lightingMode, setLightingMode] = useState<LightingMode>('day');
  const [activePreset, setActivePreset] = useState<CameraPresetId>('plaza');
  const [cameraRequest, setCameraRequest] = useState<CameraTargetRequest | null>(null);
  const [showPins, setShowPins] = useState<boolean>(true);
  const [walkMode, setWalkMode] = useState<boolean>(false);
  const [selectedPin, setSelectedPin] = useState<HeritagePin | null>(null);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [drawerOpen, setDrawerOpen] = useState<boolean>(false);
  const [quotaExceeded, setQuotaExceeded] = useState<boolean>(false);
  const [webglError, setWebglError] = useState<string | null>(null);

  const pinElsRef = useRef<Record<string, HTMLButtonElement | null>>({});
  const joystickRef = useRef<{ x: number; y: number }>({ x: 0, y: 0 });
  const nonceRef = useRef(1);
  const copy = UI_COPY[lang];

  useEffect(() => {
    const onQuota = () => setQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'h' || e.key === 'H') {
        if (document.activeElement?.tagName === 'INPUT') return;
        setDockCollapsed((prev) => !prev);
      } else if (e.key === 'Escape') {
        setSelectedPin(null);
        setDrawerOpen(false);
        if (walkMode) setWalkMode(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [walkMode]);

  const handleSelectPreset = useCallback((presetId: CameraPresetId) => {
    const preset = CAMERA_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    setWalkMode(false);
    setActivePreset(presetId);
    setSelectedPin(null);
    setCameraRequest({
      position: preset.position,
      target: preset.target,
      nonce: ++nonceRef.current,
    });
  }, []);

  const handleSelectPin = useCallback((pin: HeritagePin) => {
    setWalkMode(false);
    setSelectedPin(pin);
    setCameraRequest({
      position: pin.cameraPos,
      target: pin.cameraTarget,
      nonce: ++nonceRef.current,
    });
  }, []);

  const handleToggleWalkMode = useCallback(() => {
    setSelectedPin(null);
    setDrawerOpen(false);
    setWalkMode((v) => !v);
  }, []);

  const handlePinScreenUpdate = useCallback(
    (positions: Record<string, { x: number; y: number; visible: boolean }>) => {
      for (const pin of HERITAGE_PINS) {
        const el = pinElsRef.current[pin.id];
        if (!el) continue;
        const pos = positions[pin.id];
        if (!pos || !pos.visible) {
          el.style.opacity = '0';
          el.style.pointerEvents = 'none';
          continue;
        }
        el.style.opacity = '1';
        el.style.pointerEvents = 'auto';
        el.style.transform = `translate3d(${pos.x.toFixed(1)}px, ${pos.y.toFixed(1)}px, 0) translate(-50%, -100%)`;
      }
    },
    []
  );

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-[#0e1116] text-stone-100">
      {/* Demo Key Quota Banner */}
      {quotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Full-Bleed Isolated 3D WebGL Viewport */}
      <div className="absolute inset-0">
        {webglError ? (
          <div className="w-full h-full flex flex-col items-center justify-center p-8 text-center bg-[#12161d]">
            <Compass className="w-10 h-10 text-[#129eb8] mb-3" />
            <h1 className="font-display text-2xl font-bold text-stone-100">{copy.title}</h1>
            <p className="text-sm text-stone-400 max-w-md mt-2">{webglError}</p>
          </div>
        ) : (
          <MugTepaCanvas
            lightingMode={lightingMode}
            cameraRequest={cameraRequest}
            showPins={showPins}
            walkMode={walkMode}
            joystickRef={joystickRef}
            onPinScreenUpdate={handlePinScreenUpdate}
            onWebGlError={setWebglError}
          />
        )}
      </div>

      {/* Subtle Eye-Level Crosshair & Exit Pill in Walk Mode */}
      {walkMode && !webglError && (
        <>
          <div
            aria-hidden="true"
            className="fixed left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 z-10 pointer-events-none w-2 h-2 rounded-full border border-white/75 bg-white/30 shadow-sm"
          />
          <TouchJoystick joystickRef={joystickRef} />
          <div className="fixed top-4 right-4 z-20 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setWalkMode(false)}
              className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#d9a441] hover:bg-[#e4b14e] text-stone-950 text-xs font-semibold shadow-xl cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" />
              <span>{copy.exitWalk}</span>
            </button>
          </div>
        </>
      )}

      {/* Projected Interactive 3D Heritage Pins (Hidden while Walking) */}
      {showPins && !walkMode && !webglError && (
        <div className="absolute inset-0 pointer-events-none z-10 overflow-hidden">
          {HERITAGE_PINS.map((pin, idx) => {
            const isSelected = selectedPin?.id === pin.id;
            return (
              <button
                key={pin.id}
                ref={(node) => {
                  pinElsRef.current[pin.id] = node;
                }}
                type="button"
                onClick={() => handleSelectPin(pin)}
                style={{ opacity: 0, left: 0, top: 0 }}
                className={`absolute flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-colors duration-150 cursor-pointer shadow-lg border whitespace-nowrap ${
                  isSelected
                    ? 'bg-[#129eb8] text-white border-[#8ce8fa]'
                    : 'bg-[#13171f]/90 text-stone-100 border-white/20 hover:bg-[#192230] hover:border-[#129eb8]'
                }`}
              >
                <span className="font-mono-tabular text-[11px] font-semibold text-[#e6b956]">
                  0{idx + 1}
                </span>
                <span>{pin.title[lang]}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Minimal Top-Left Title & Geographic Identity */}
      <header className="fixed top-4 left-4 z-20 pointer-events-none max-w-[min(460px,84vw)]">
        <div className="pointer-events-auto bg-[#12161d]/88 border border-white/12 rounded-xl px-4 py-2.5 shadow-lg">
          <h1 className="font-display text-lg sm:text-xl font-bold tracking-tight text-stone-50 leading-tight">
            {copy.title}
          </h1>
          <p className="text-[11px] sm:text-xs text-stone-300 mt-0.5 flex flex-wrap items-center gap-x-2">
            <span>{copy.subtitle}</span>
            <span aria-hidden="true" className="text-stone-500">·</span>
            <span className="font-mono-tabular text-[#67d5ea]">39.9142° N, 69.0031° E</span>
          </p>
        </div>
      </header>

      {/* Selected Pin Architectural Detail Card */}
      {selectedPin && !walkMode && (
        <aside className="fixed bottom-28 left-1/2 -translate-x-1/2 z-30 w-[min(540px,92vw)] bg-[#141820]/95 border border-white/15 rounded-2xl p-4 sm:p-5 shadow-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] font-medium text-[#e6b956]">
                {selectedPin.subtitle[lang]}
              </p>
              <h2 className="font-display text-xl font-bold text-stone-50 mt-0.5">
                {selectedPin.title[lang]}
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setSelectedPin(null)}
              className="p-1.5 rounded-lg text-stone-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
              aria-label={copy.close}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
          <p className="text-xs sm:text-sm text-stone-300 leading-relaxed mt-2.5">
            {selectedPin.description[lang]}
          </p>
          <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-stone-400">
            {selectedPin.facts[lang].map((fact, idx) => (
              <span key={idx} className="flex items-center gap-1.5">
                <span className="text-[#129eb8]" aria-hidden="true">—</span>
                <span>{fact}</span>
              </span>
            ))}
          </div>
        </aside>
      )}

      {/* Collapsible Bottom-Center Unified Control Dock */}
      <div
        className={`fixed bottom-4 left-1/2 -translate-x-1/2 z-20 w-[min(1060px,95vw)] transition-transform duration-200 ease-out ${
          dockCollapsed ? 'translate-y-[calc(100%-24px)]' : 'translate-y-0'
        }`}
      >
        <div className="flex justify-center mb-1.5">
          <button
            type="button"
            onClick={() => setDockCollapsed((v) => !v)}
            className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#141820]/92 border border-white/15 text-[11px] font-medium text-stone-300 hover:text-white hover:border-white/30 transition-colors cursor-pointer shadow-md"
          >
            {dockCollapsed ? (
              <>
                <ChevronUp className="w-3.5 h-3.5" />
                <span>{copy.showControls}</span>
              </>
            ) : (
              <>
                <ChevronDown className="w-3.5 h-3.5" />
                <span>{copy.hideControls}</span>
              </>
            )}
          </button>
        </div>

        <div className="bg-[#12161d]/94 border border-white/15 rounded-2xl px-3.5 py-2.5 shadow-2xl">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            {walkMode ? (
              <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[#129eb8]/15 border border-[#129eb8]/40 text-xs text-stone-100">
                <Footprints className="w-4 h-4 text-[#67d5ea] shrink-0" />
                <span className="hidden sm:inline">{copy.walkHintDesktop}</span>
                <span className="sm:hidden">{copy.walkHintTouch}</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/10 overflow-x-auto">
                <span className="hidden sm:inline-flex items-center gap-1 px-2 text-[11px] text-stone-400 whitespace-nowrap">
                  <Camera className="w-3.5 h-3.5 text-[#129eb8]" />
                  {copy.cameraLabel}
                </span>
                {CAMERA_PRESETS.map((preset) => {
                  const active = activePreset === preset.id && !selectedPin;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => handleSelectPreset(preset.id)}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#129eb8] text-white'
                          : 'text-stone-300 hover:text-white hover:bg-white/10'
                      }`}
                    >
                      {preset.label[lang]}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Lighting Mode Segmented Control */}
            <div className="flex items-center gap-1 bg-black/30 p-1 rounded-xl border border-white/10">
              {(
                [
                  { id: 'day', icon: Sun, label: copy.lightingModes.day },
                  { id: 'sunset', icon: Sunset, label: copy.lightingModes.sunset },
                  { id: 'night', icon: Moon, label: copy.lightingModes.night },
                ] as const
              ).map(({ id, icon: Icon, label }) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setLightingMode(id)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    lightingMode === id
                      ? 'bg-[#d9a441] text-stone-950 font-semibold'
                      : 'text-stone-300 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{label}</span>
                </button>
              ))}
            </div>

            {/* Tourist Walk Mode CTA, Pins, RU/TJ & Maps Drawer */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={handleToggleWalkMode}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  walkMode
                    ? 'bg-[#d9a441] border-[#f0c76b] text-stone-950 shadow-md'
                    : 'bg-[#129eb8] hover:bg-[#15b1ce] border-[#67d5ea]/60 text-white shadow-md'
                }`}
              >
                <Footprints className="w-3.5 h-3.5" />
                <span>{walkMode ? copy.exitWalk : copy.walkMode}</span>
              </button>

              {!walkMode && (
                <button
                  type="button"
                  onClick={() => {
                    setShowPins((v) => !v);
                    setSelectedPin(null);
                  }}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                    showPins
                      ? 'bg-[#129eb8]/20 border-[#129eb8]/60 text-[#7ce2f5]'
                      : 'bg-black/30 border-white/10 text-stone-400 hover:text-white'
                  }`}
                >
                  <MapPin className="w-3.5 h-3.5" />
                  <span>{copy.pinsOn}</span>
                </button>
              )}

              <div className="flex items-center bg-black/30 p-0.5 rounded-xl border border-white/10">
                {(['ru', 'tj'] as const).map((code) => (
                  <button
                    key={code}
                    type="button"
                    onClick={() => setLang(code)}
                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold uppercase transition-colors cursor-pointer ${
                      lang === code
                        ? 'bg-stone-100 text-stone-950'
                        : 'text-stone-400 hover:text-white'
                    }`}
                  >
                    {code}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setDrawerOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium bg-[#182232] hover:bg-[#1e2c40] border border-[#129eb8]/50 text-stone-100 whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                <MapIcon className="w-3.5 h-3.5 text-[#67d5ea]" />
                <span>{copy.mapAndGuide}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Satellite Map & Grounded Historical Reference Drawer */}
      <MapsAndGroundingDrawer
        open={drawerOpen}
        lang={lang}
        onClose={() => setDrawerOpen(false)}
      />
    </div>
  );
}
