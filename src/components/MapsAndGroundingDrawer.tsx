import React, { useCallback, useEffect, useState } from 'react';
import {
  APIProvider,
  AdvancedMarker,
  InfoWindow,
  Map as GoogleMap,
  Pin,
  useAdvancedMarkerRef,
} from '@vis.gl/react-google-maps';
import { ExternalLink, Globe, MapPin, RefreshCw, X } from 'lucide-react';
import { Lang, MUG_TEPA_COORDS, UI_COPY } from '../data/mugTepaData';

interface MapsAndGroundingDrawerProps {
  open: boolean;
  lang: Lang;
  onClose: () => void;
}

type DrawerTab = 'map' | 'history' | 'location';

interface SearchSource {
  uri: string;
  title: string;
}

interface MapsPlaceSource {
  uri: string;
  title: string;
  reviewSnippets?: Array<{ uri?: string; title?: string }>;
}

const RAW_MAPS_API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined)?.trim() ?? '';
const MAPS_API_KEY =
  RAW_MAPS_API_KEY && !/^(MY_|YOUR_|REPLACE_|PLACEHOLDER)/i.test(RAW_MAPS_API_KEY)
    ? RAW_MAPS_API_KEY
    : '';

const STATIC_HISTORY_FALLBACK: Record<Lang, { text: string; sources: SearchSource[] }> = {
  ru: {
    text:
      'Крепость Муг-Теппа (Қалъаи Муғтеппа) — древнее городище и цитадель в центре Истаравшана (Согдийская область, Таджикистан), история которой восходит к античному периоду и раннему Средневековью.\n\n' +
      'В 2018 году в рамках юбилейных мероприятий была проведена масштабная историко-архитектурная реконструкция комплекса: восстановлены высокие стены из песочно-бежевого кирпича с бойницами и угловыми бастионами, монументальный южный пештак с золотыми ребристыми куполами, веерная гранитная лестница, парковая аллея и двухъярусный открытый амфитеатр с колоннадой.',
    sources: [
      {
        title: 'Координаты комплекса: 39.9142° N, 69.0031° E (Google Maps)',
        uri: 'https://www.google.com/maps?q=39.9142,69.0031',
      },
    ],
  },
  tj: {
    text:
      'Қалъаи Муғтеппа — яке аз бошишгоҳҳо ва қалъаҳои бостонии маркази шаҳри Истаравшан (вилояти Суғд, Тоҷикистон) буда, таърихи он ба давраи қадим ва асрҳои миёна мерасад.\n\n' +
      'Соли 2018 қалъа пурра таҷдид гардид: деворҳои баланди хишти регранг бо тиркашу бурҷҳо, пештоки асосии ҷанубӣ бо гунбазҳои тиллоӣ, зинапояи васеи сангӣ, гулгаштҳои боғӣ ва амфитеатри дуошёнаи сутундор бунёд карда шуданд.',
    sources: [
      {
        title: 'Мавқеъ дар харита: 39.9142° N, 69.0031° E (Google Maps)',
        uri: 'https://www.google.com/maps?q=39.9142,69.0031',
      },
    ],
  },
};

const STATIC_LOCATION_FALLBACK: Record<Lang, { text: string; places: MapsPlaceSource[] }> = {
  ru: {
    text:
      'Цитадель Муг-Теппа возвышается на природно-искусственном холме высотой около 14 метров в историческом центре Истаравшана у подножия Туркестанского хребта.\n\n' +
      'Главный вход и веерная гранитная лестница обращены на юг — к узорчатой нижней площади и подъездной петле с улицы Октябрьской, а с запада и севера к подножию холма примыкают жилые кварталы старого города.',
    places: [
      {
        title: 'Қалъаи Муғтеппа (Istaravshan, Tajikistan)',
        uri: 'https://www.google.com/maps?q=39.9142,69.0031',
      },
    ],
  },
  tj: {
    text:
      'Қалъаи Муғтеппа дар болои теппаи баландиаш тақрибан 14 метр дар маркази таърихии Истаравшан, дар доманаи қаторкӯҳи Туркистон ҷойгир аст.\n\n' +
      'Даромадгоҳи асосӣ ва зинапояи васеъ ба самти ҷануб — ба сӯи майдони нақшин ва гардишгоҳи роҳ нигаронида шуда, дар атрофи теппа маҳаллаҳои истиқоматии шаҳр воқеъ гардидаанд.',
    places: [
      {
        title: 'Қалъаи Муғтеппа (Истаравшан, Тоҷикистон)',
        uri: 'https://www.google.com/maps?q=39.9142,69.0031',
      },
    ],
  },
};

const MugTepaMapMarker: React.FC<{ lang: Lang }> = ({ lang }) => {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoOpen, setInfoOpen] = useState(true);

  const handleOpen = useCallback(() => setInfoOpen(true), []);
  const handleClose = useCallback(() => setInfoOpen(false), []);

  return (
    <>
      <AdvancedMarker
        ref={markerRef}
        position={MUG_TEPA_COORDS}
        onClick={handleOpen}
        title="Mug-Tepa Fortress (Қалъаи Муғтеппа)"
      >
        <Pin background="#0e9eb8" borderColor="#084e5c" glyphColor="#f5e6b3" scale={1.15} />
      </AdvancedMarker>
      {infoOpen && marker && (
        <InfoWindow anchor={marker} onCloseClick={handleClose} maxWidth={260}>
          <div className="text-stone-900 p-1 text-xs leading-relaxed">
            <p className="font-semibold text-sm text-stone-950">
              {lang === 'tj' ? 'Қалъаи Муғтеппа' : 'Крепость Муг-Теппа'}
            </p>
            <p className="text-stone-600 mt-0.5">
              {lang === 'tj'
                ? 'Истаравшан, вилояти Суғд, Тоҷикистон'
                : 'Истаравшан, Согдийская область, Таджикистан'}
            </p>
            <p className="font-mono text-[11px] text-stone-700 mt-1">
              39.9142° N, 69.0031° E
            </p>
          </div>
        </InfoWindow>
      )}
    </>
  );
};

export const MapsAndGroundingDrawer: React.FC<MapsAndGroundingDrawerProps> = ({
  open,
  lang,
  onClose,
}) => {
  const [tab, setTab] = useState<DrawerTab>('map');

  // Search Grounding State
  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyData, setHistoryData] = useState<Record<string, { text: string; sources: SearchSource[] }>>({});

  // Maps Grounding State
  const [locationLoading, setLocationLoading] = useState(false);
  const [locationError, setLocationError] = useState<string | null>(null);
  const [locationData, setLocationData] = useState<Record<string, { text: string; places: MapsPlaceSource[] }>>({});

  const copy = UI_COPY[lang];

  const fetchHistory = useCallback(async (targetLang: Lang) => {
    setHistoryLoading(true);
    setHistoryError(null);
    try {
      const res = await fetch('./api/grounding/history', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: targetLang }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setHistoryData((prev) => ({
          ...prev,
          [targetLang]: STATIC_HISTORY_FALLBACK[targetLang],
        }));
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Request failed');
      }
      setHistoryData((prev) => ({
        ...prev,
        [targetLang]: {
          text: json.text ?? '',
          sources: Array.isArray(json.sources) ? json.sources : [],
        },
      }));
    } catch {
      setHistoryData((prev) => ({
        ...prev,
        [targetLang]: STATIC_HISTORY_FALLBACK[targetLang],
      }));
    } finally {
      setHistoryLoading(false);
    }
  }, []);

  const fetchLocation = useCallback(async (targetLang: Lang) => {
    setLocationLoading(true);
    setLocationError(null);
    try {
      const res = await fetch('./api/grounding/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lang: targetLang }),
      });
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setLocationData((prev) => ({
          ...prev,
          [targetLang]: STATIC_LOCATION_FALLBACK[targetLang],
        }));
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || 'Request failed');
      }
      setLocationData((prev) => ({
        ...prev,
        [targetLang]: {
          text: json.text ?? '',
          places: Array.isArray(json.places) ? json.places : [],
        },
      }));
    } catch {
      setLocationData((prev) => ({
        ...prev,
        [targetLang]: STATIC_LOCATION_FALLBACK[targetLang],
      }));
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    if (tab === 'history' && !historyData[lang] && !historyLoading) {
      fetchHistory(lang);
    } else if (tab === 'location' && !locationData[lang] && !locationLoading) {
      fetchLocation(lang);
    }
  }, [open, tab, lang, historyData, locationData, historyLoading, locationLoading, fetchHistory, fetchLocation]);

  if (!open) return null;

  const currentHistory = historyData[lang];
  const currentLocation = locationData[lang];

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center p-4 bg-black/65"
      role="dialog"
      aria-modal="true"
      aria-label={copy.drawerTitle}
    >
      <div className="w-full max-w-4xl h-[min(640px,86vh)] bg-[#141820] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden text-stone-100">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-5 py-3.5 border-b border-white/10">
          <div className="min-w-0">
            <h2 className="font-display text-xl font-bold text-stone-50 truncate">
              {copy.drawerTitle}
            </h2>
            <p className="text-xs text-stone-400 font-mono-tabular mt-0.5 truncate">
              {copy.coordsLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-stone-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer shrink-0"
            aria-label={copy.close}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="px-5 py-2.5 border-b border-white/10 bg-[#10131a] flex items-center gap-1.5 overflow-x-auto">
          <button
            type="button"
            onClick={() => setTab('map')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'map'
                ? 'bg-[#129eb8] text-white'
                : 'text-stone-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {copy.tabMap}
          </button>
          <button
            type="button"
            onClick={() => setTab('history')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'history'
                ? 'bg-[#129eb8] text-white'
                : 'text-stone-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            {copy.tabHistory}
          </button>
          <button
            type="button"
            onClick={() => setTab('location')}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 flex items-center gap-1.5 transition-colors cursor-pointer ${
              tab === 'location'
                ? 'bg-[#129eb8] text-white'
                : 'text-stone-300 hover:text-white hover:bg-white/10'
            }`}
          >
            <MapPin className="w-3.5 h-3.5" />
            {copy.tabLocation}
          </button>
        </div>

        {/* Content Body */}
        <div className="flex-1 min-h-0 overflow-y-auto custom-scroll">
          {tab === 'map' && (
            <div className="w-full h-full relative">
              {MAPS_API_KEY ? (
                <APIProvider
                  apiKey={MAPS_API_KEY}
                  libraries={['marker']}
                  language={lang === 'tj' ? 'tg' : 'ru'}
                  region="TJ"
                >
                  <GoogleMap
                    mapId="DEMO_MAP_ID"
                    defaultCenter={MUG_TEPA_COORDS}
                    defaultZoom={17}
                    mapTypeId="hybrid"
                    gestureHandling="greedy"
                    internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                    style={{ width: '100%', height: '100%' }}
                  >
                    <MugTepaMapMarker lang={lang} />
                  </GoogleMap>
                </APIProvider>
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center text-stone-300 gap-2">
                  <MapPin className="w-8 h-8 text-[#129eb8]" />
                  <p className="text-sm font-medium">
                    {lang === 'tj'
                      ? 'Қалъаи Муғтеппа · Истаравшан'
                      : 'Крепость Муг-Теппа · Истаравшан'}
                  </p>
                  <p className="text-xs font-mono text-stone-400">39.9142° N, 69.0031° E</p>
                  <a
                    href="https://www.google.com/maps?q=39.9142,69.0031"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#129eb8] hover:bg-[#15b1ce] text-white text-xs font-medium transition-colors"
                  >
                    <span>{lang === 'tj' ? 'Кушодан дар Google Maps' : 'Открыть в Google Maps'}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              )}
            </div>
          )}

          {tab === 'history' && (
            <div className="p-6 space-y-5">
              {historyLoading && (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-stone-300">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#129eb8]" />
                  <p className="text-sm">{copy.loadingGrounding}</p>
                </div>
              )}

              {!historyLoading && historyError && (
                <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-sm flex items-center justify-between gap-4">
                  <span>{historyError}</span>
                  <button
                    type="button"
                    onClick={() => fetchHistory(lang)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs font-medium shrink-0 cursor-pointer"
                  >
                    {copy.retry}
                  </button>
                </div>
              )}

              {!historyLoading && currentHistory && (
                <>
                  <div className="text-sm leading-relaxed text-stone-200 whitespace-pre-line">
                    {currentHistory.text}
                  </div>
                  {currentHistory.sources.length > 0 && (
                    <div className="pt-4 border-t border-white/10">
                      <h3 className="text-xs font-semibold text-stone-400 mb-2.5">
                        {copy.sourcesTitle}
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {currentHistory.sources.map((src, i) => (
                          <a
                            key={`${src.uri}-${i}`}
                            href={src.uri}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-[#67d5ea] transition-colors"
                          >
                            <span className="truncate">{src.title || src.uri}</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}

          {tab === 'location' && (
            <div className="p-6 space-y-5">
              {locationLoading && (
                <div className="py-12 flex flex-col items-center justify-center gap-3 text-stone-300">
                  <RefreshCw className="w-6 h-6 animate-spin text-[#129eb8]" />
                  <p className="text-sm">{copy.loadingGrounding}</p>
                </div>
              )}

              {!locationLoading && locationError && (
                <div className="p-4 rounded-xl bg-amber-950/40 border border-amber-500/30 text-amber-200 text-sm flex items-center justify-between gap-4">
                  <span>{locationError}</span>
                  <button
                    type="button"
                    onClick={() => fetchLocation(lang)}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-xs font-medium shrink-0 cursor-pointer"
                  >
                    {copy.retry}
                  </button>
                </div>
              )}

              {!locationLoading && currentLocation && (
                <>
                  <div className="text-sm leading-relaxed text-stone-200 whitespace-pre-line">
                    {currentLocation.text}
                  </div>
                  {currentLocation.places.length > 0 && (
                    <div className="pt-4 border-t border-white/10">
                      <h3 className="text-xs font-semibold text-stone-400 mb-2.5">
                        {copy.sourcesTitle} (Google Maps)
                      </h3>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {currentLocation.places.map((p, idx) => (
                          <div
                            key={`${p.uri}-${idx}`}
                            className="p-3 rounded-lg bg-white/5 border border-white/10 space-y-1.5"
                          >
                            {p.uri ? (
                              <a
                                href={p.uri}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center justify-between gap-2 text-xs font-medium text-[#67d5ea] hover:underline"
                              >
                                <span className="truncate">{p.title}</span>
                                <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                              </a>
                            ) : (
                              <p className="text-xs font-medium text-stone-200">{p.title}</p>
                            )}
                            {p.reviewSnippets && p.reviewSnippets.length > 0 && (
                              <div className="space-y-1 pt-1">
                                {p.reviewSnippets.map((rs, rIdx) =>
                                  rs.uri ? (
                                    <a
                                      key={rIdx}
                                      href={rs.uri}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="block text-[11px] text-stone-400 hover:text-stone-200 truncate"
                                    >
                                      {rs.title || rs.uri}
                                    </a>
                                  ) : null
                                )}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
