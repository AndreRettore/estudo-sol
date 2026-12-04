# Estudo Solar 3D

Simulador interativo de incidência solar, sombras e trajetória do sol em **3D** diretamente no navegador (HTML + Three.js, 100% autocontido, sem necessidade de build ou backend).

## Locais Disponíveis

Use o menu dropdown no topo do painel para alternar entre os estudos:

1. **Rua Maripá** (`index.html` — página inicial padrão)
   - Edifício residencial de 12 pavimentos (Serra, Belo Horizonte - MG) com entorno modelado, seleção por andar e passeio interno em 3D.
2. **Rua Bellevue** (`novo-local.html`)
   - Residência térrea + edícula nos fundos (Vila Castela, Nova Lima - MG), quadra, quiosque, vizinhança, corte de telhado (**Planta 3D**) e interior 3D navegável de todos os cômodos.

## Recursos

- **Motor Astronômico Real (NOAA):** cálculo preciso de azimute, elevação, nascer e pôr do sol para qualquer dia do ano e horário (UTC-3 / BRT), com atalhos para Solstício de Verão, Equinócio, Solstício de Inverno e data atual.
- **Trajetória Solar 3D & Sombras em Tempo Real:** arcos solares anuais, anel de horizonte, bússola interativa e sombras projetadas pelas edificações vizinhas.
- **Diagnóstico de Insolação por Fachada:** análise em tempo real (via *raycasting*) indicando sol direto, sol parcial, sombra própria ou sombreamento pelo entorno.
- **Visualização Interna 3D (Câmera `0,5×` Ultra-Wide):** navegação em 1ª pessoa com lente grande-angular (`82°` FOV, alternável para `1×`), atalhos rápidos por cômodo, controle de iluminação interna e suporte a arraste 360° + teclado (`WASD` / setas).
- **Interface Responsiva (Desktop & Mobile):** painel translúcido com controles compactos para celular.

## Como Usar

Basta abrir o arquivo [`index.html`](index.html) diretamente no navegador ou servir a pasta com qualquer servidor estático:

```bash
python3 -m http.server 8000
```

Depois acesse `http://localhost:8000`.

## Tecnologias

- HTML5 / CSS3 / JavaScript (Vanilla)
- [Three.js](https://threejs.org/) (`r147`) + `OrbitControls`
- Texturas procedurais via HTML5 Canvas e *sky dome* em GLSL

## Licença

Este projeto é distribuído sob a licença **GNU Affero General Public License v3.0 (AGPL-3.0)**. Consulte o arquivo [`LICENSE`](LICENSE) para mais detalhes.
