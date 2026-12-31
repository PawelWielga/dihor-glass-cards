import './shared/styles/theme.css';
import './shared/styles/core.css';

import './cards/person/dihor-person-card';
import './cards/minecraft/dihor-minecraft-card';
import './cards/toggle-button/dihor-toggle-button-card';
import './cards/tv-remote/dihor-tv-remote-card';
import './cards/ai-usage/dihor-ai-usage-card';
import './cards/cycle/dihor-cycle-card';
// Możesz dodawać kolejne komponenty bez zmian w konfiguracji

// Dodatkowo eksportujemy klasy, aby programiści mogli importować komponenty bezpośrednio
export { PersonCard } from './cards/person/dihor-person-card';
export { MinecraftCard } from './cards/minecraft/dihor-minecraft-card';
export { ToggleButtonCard } from './cards/toggle-button/dihor-toggle-button-card';
export { TvRemoteCard } from './cards/tv-remote/dihor-tv-remote-card';
export { AiUsageCard } from './cards/ai-usage/dihor-ai-usage-card';
export { CycleCard } from './cards/cycle/dihor-cycle-card';
