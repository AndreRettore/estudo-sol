# Estudo Solar 3D

Simulador interativo de incidência solar, sombras e trajetória do sol em **3D**, construído com **Three.js + React + TypeScript + Vite**.

## Locais Disponíveis

Use o menu dropdown no topo do painel para alternar instantaneamente entre os estudos (sem recarregar a página):

1. **Rua Maripá** (`?local=maripa` — padrão)
   - Edifício residencial de 12 pavimentos (Edifício Moisés Garcia — Serra, Belo Horizonte - MG) com entorno modelado, seleção por andar e passeio interno em 3D.
2. **Rua Bellevue** (`?local=bellevue`)
   - Residência térrea + edícula nos fundos (Vila Castela, Nova Lima - MG), quadra, quiosque, vizinhança, corte de telhado (**Planta 3D**) e interior 3D navegável de 11 cômodos/pontos.

## Recursos

- **Motor Astronômico Real (NOAA):** cálculo preciso de azimute, elevação, nascer e pôr do sol para qualquer dia do ano e horário (UTC-3 / BRT), com atalhos para Solstício de Verão, Equinócio, Solstício de Inverno e data atual.
- **Trajetória Solar 3D & Sombras em Tempo Real:** arcos solares anuais, anel de horizonte, bússola interativa e sombras projetadas pelas edificações vizinhas.
- **Diagnóstico de Insolação por Fachada:** análise em tempo real (via *raycasting*) indicando sol direto, sol parcial, sombra própria ou sombreamento pelo entorno.
- **Visualização Interna 3D (Câmera `0,5×` Ultra-Wide):** navegação em 1ª pessoa com lente grande-angular (`82°` FOV, alternável para `1×`), atalhos rápidos por cômodo, controle de iluminação interna e suporte a arraste 360° + teclado (`WASD` / setas).
- **Interface Responsiva (Desktop & Mobile):** painel translúcido com controles compactos para celular (retrato e paisagem) e modo tela limpa.

## Desenvolvimento

```bash
npm install
npm run dev
```

Build de produção e checagem de tipos:

```bash
npm run typecheck
npm run build
npm run preview
```

## Arquitetura

- `src/engine/solarMath.ts` — Motor astronômico NOAA e utilitários de data/hora.
- `src/engine/textures.ts` — Geradores de texturas procedurais via HTML5 Canvas (`SRGBColorSpace`).
- `src/engine/skyDome.ts` — *Sky dome* atmosférico em GLSL com halo solar e estrelas noturnas.
- `src/engine/solarPath3D.ts` — Arcos solares 3D, anel de horizonte, badges cardeais e orbe solar.
- `src/engine/SolarEngine.ts` — Controlador Three.js (câmera, `OrbitControls`, iluminação, walkthrough `WASD`, troca e descarte limpo de cenas).
- `src/engine/scenes/maripaScene.ts` e `src/engine/scenes/bellevueScene.ts` — Cenas 3D tipadas de cada imóvel.
- `src/components/` — Interface React modular (`SolarCanvas`, `DesktopSidebar`, `TelemetryHud`, `InteriorBar`, `CompassWidget`, `MobileHud`, `Loader`).

## Tecnologias

- [React 19](https://react.dev/) + [TypeScript](https://www.typescriptlang.org/) + [Vite](https://vite.dev/)
- [Three.js](https://threejs.org/) (`0.170`) + `OrbitControls`
- Texturas procedurais via HTML5 Canvas e *sky dome* em GLSL

## Licença

Este projeto é distribuído sob a licença **GNU Affero General Public License v3.0 (AGPL-3.0)**. Consulte o arquivo [`LICENSE`](LICENSE) para mais detalhes.
