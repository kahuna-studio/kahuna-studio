    ┌──────────────────────────────────────┐
    │              Library                 │
    │  - Functions, data types, enums      │
    │  - No signal graph                   │
    └──────────────────────────────────────┘
                      │
                      ▼
    ┌──────────────────────────────────────┐
    │              Module                  │
    │  - Defines input/output ports        │
    │  - Contains FRP / DSP expressions    │
    │  - May include other modules         │
    │  - Declarative, reusable logic       │
    └──────────────────────────────────────┘
                      │
                      ▼
    ┌──────────────────────────────────────┐
    │               Patch                  │
    │  - Instantiates modules              │
    │  - Connects ports (wiring)           │
    │  - May contain sub-patches           │
    │  - Represents an actual signal graph │
    └──────────────────────────────────────┘
                      │
                      ▼
    ┌──────────────────────────────────────┐
    │               Device                 │
    │  - Wraps a patch                     │
    │  - Defines export target (VST, EXE)  │
    │  - May include metadata, presets     │
    │  - Top-level entry point             │
    └──────────────────────────────────────┘
