# Қалъаи Муғтеппа · Mug-Tepa Fortress 3D Digital Twin

Interactive 3D architectural digital twin of **Kalai Mug-Tepa (Қалъаи Муғтеппа)** in the historic center of **Istaravshan, Tajikistan** (`39.9142° N, 69.0031° E`), built to reflect its **2018 historical reconstruction** with authentic satellite proportions, procedural PBR brickwork, colonnaded amphitheater, landscaped courtyard, and First-Person Tourist Walk Mode.

**Created by Hasan Group Ecosystem**

---

## English

### Overview & Key Features
- **Accurate Satellite Footprint & Terrain**: Models the real irregular triangular-trapezoidal citadel hill (~14 m elevation) in Istaravshan, surrounded by pitched-roof Tajik residential neighborhoods, terraced greenery, southern asphalt loop road, and distant Turkestan Range foothills.
- **2018 Architectural Reconstruction**:
  - **Main Southern Peshtak**: Sandy-beige baked-brick portal with pointed iwan archway, carved walnut double gates, 6 upper recessed lancet niches, flanking cylindrical *guldasta* towers with ribbed gold domes, and a large central gold ribbed dome.
  - **Fortress Walls & Tunnel**: Continuous battered brick perimeter walls with vertical embrasures, crenellated merlons, smooth cylindrical corner bastions, inner covered colonnade gallery, and the southern vehicle tunnel entrance.
  - **Fan-Shaped Staircase & Patterned Plaza**: Semi-circular stepped granite flare at the foot of the hill, yellow-ochre slope retaining wall, and concentric circular stone paving.
  - **Two-Story Colonnaded Amphitheater**: Ground-floor semicircular glazed windows with white mullions and archivolts, curved exterior staircases, second-floor open colonnade with turned balusters and dentil cornice, Tajik geometric mosaic arena floor, 10 radial seating wedges with terracotta-red stepped aisles, and a raised northern performance stage.
  - **Courtyard Park & Western Gazebo**: Axial checkered promenade lined with blooming rose bushes, conical thujas, vintage double-arm streetlamps, park benches, three circular planter plazas, and a walk-in open-sided western gazebo with a light-blue dome.
- **First-Person Tourist Walk Mode**: Seamless gravity-and-collision walking across the lower plaza, fan staircase, gate, amphitheater concourse, stage steps, and western gazebo, complete with a mobile touch joystick.
- **Dynamic Lighting & Bilingual UI**: Instant switching between **Day**, **Sunset**, and **Night** lighting, interactive 3D heritage pins, camera presets, and **Russian (`RU`) / Tajik (`TJ`)** interface translation.

### Controls
- **Orbit Mode**:
  - **Left-drag**: Rotate camera around the citadel
  - **Scroll wheel / Pinch**: Zoom in and out
  - **Right-drag**: Pan view
  - **Click numbered pins (`01`–`06`)**: Fly to architectural landmark and open details
- **Tourist Walk Mode (`Режим туриста` / `Сайругашт`)**:
  - **`W A S D` / Arrow Keys**: Walk forward, backward, and strafe
  - **`Shift`**: Sprint
  - **Mouse drag (or double-click to lock pointer)**: Look around
  - **Touch screen (mobile/tablet)**: Left virtual joystick to walk, drag anywhere else to look around
  - **`H`**: Show/hide control dock · **`Esc`**: Exit walk mode or close active panels

### Tech Stack
- **Frontend**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **3D Rendering**: Three.js (procedural canvas PBR textures, instanced geometry, dynamic lighting & shadows, custom first-person walk physics)
- **Optional Geo & AI Integrations**: `@vis.gl/react-google-maps` (`VITE_GOOGLE_MAPS_API_KEY`) and Express + `@google/genai` grounding endpoints with automatic static fallbacks for GitHub Pages

### Local Development & GitHub Pages Deployment
```bash
npm install --legacy-peer-deps
npm run dev       # Local dev server on port 3000
npm run build     # Production build into ./dist
```
Push to `main` to automatically build `./dist` and deploy to GitHub Pages via `.github/workflows/deploy.yml` (ensure **Settings → Pages → Source** is set to **GitHub Actions**).

---

## Русский

### Описание и ключевые особенности
Интерактивный 3D цифровой двойник древней цитадели **Калаи Муг-Теппа (Қалъаи Муғтеппа)** в центре города **Истаравшан, Таджикистан** (`39.9142° N, 69.0031° E`), воссоздающий её **историческую реконструкцию 2018 года** по реальному спутниковому контуру и архивным фотографиям.

**Разработано в экосистеме Hasan Group Ecosystem**

- **Точный спутниковый контур и рельеф**: Треугольно-трапециевидный холм высотой около 14 м, окружённый реальной жилой застройкой Истаравшана со скатными крышами, асфальтовой разворотной петлёй на юге и предгорьями Туркестанского хребта на горизонте.
- **Архитектура реконструкции 2018 года**:
  - **Главный южный пештак**: Портал из тёплого песочно-бежевого кирпича со стрельчатой аркой, резными ореховыми воротами, рядом из 6 малых арочных окон, двумя цилиндрическими гулдастами и большим золотым ребристым куполом.
  - **Крепостные стены и туннель**: Высокие стены с вертикальными бойницами и зубцами, гладкие цилиндрические угловые бастионы, крытая внутренняя колоннадная галерея и прямоугольный автомобильный туннель.
  - **Веерная лестница и узорчатая площадь**: Полукруглый каменный веер у подножия, жёлто-охристая подпорная стена на склоне и нижняя площадь с крупным круговым орнаментом.
  - **Двухъярусный амфитеатр с колоннадой**: Первый этаж с остеклёнными полукруглыми окнами и пилястрами, симметричные внешние лестницы, открытая белая колоннада второго этажа с балюстрадой и зубчатым карнизом, центральная арена с таджикским мозаичным узором, 10 секторов зрительских трибун и северная сцена с парадным задником.
  - **Внутренний парк и западный павильон**: Плиточная аллея с цветущими розами, туями, парковыми скамейками и двухрожковыми фонарями, три круглые клумбы и открытая квадратная беседка с голубым куполом в западном углу двора.
- **Режим туриста (прогулка от первого лица)**: Полноценное передвижение пешком по площади, веерной лестнице, через главные ворота, по парковым аллеям, внутрь амфитеатра, на сцену и в западную беседку.
- **Освещение и двуязычный интерфейс**: Переключение режимов **День / Закат / Ночь**, интерактивные архитектурные метки, пресеты камеры и переключение языка **RU / TJ**.

### Управление
- **Режим орбиты (обзор)**:
  - **Левая кнопка мыши + перетаскивание**: Вращение камеры
  - **Колёсико мыши**: Приближение / отдаление
  - **Правая кнопка мыши**: Панорамирование
  - **Клик по меткам (`01`–`06`)**: Перелёт к объекту и описание
- **Режим туриста (`Режим туриста`)**:
  - **`W A S D` / Стрелки**: Ходьба вперёд, назад и в стороны
  - **`Shift`**: Ускоренный шаг / бег
  - **Перетаскивание мышью (или двойной клик для захвата курсора)**: Осмотр по сторонам
  - **Сенсорные экраны**: Виртуальный джойстик слева для ходьбы, свайп по экрану для обзора
  - **`H`**: Скрыть/показать панель управления · **`Esc`**: Выход из режима прогулки или закрытие окон

### Технологический стек
- **Фронтенд**: React 19, TypeScript, Vite 8, Tailwind CSS v4, Lucide React
- **3D-графика**: Three.js (процедурные PBR-текстуры, инстансинг, динамические тени и физика ходьбы)
- **Карты и справка (опционально)**: `@vis.gl/react-google-maps` (`VITE_GOOGLE_MAPS_API_KEY`) и серверные эндпоинты `@google/genai` с автоматическим автономным режимом для GitHub Pages

### Локальный запуск и деплой на GitHub Pages
```bash
npm install --legacy-peer-deps
npm run dev       # Локальный сервер на порту 3000
npm run build     # Сборка продакшн-версии в ./dist
```
При отправке изменений в ветку `main` GitHub Actions (`.github/workflows/deploy.yml`) автоматически соберёт `./dist` и опубликует сайт на **GitHub Pages** (в настройках репозитория выберите **Settings → Pages → Source: GitHub Actions**).
