import type { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SIGBOVINO — Sistema de Gestión Bovina',
    short_name: 'SIGBOVINO',
    description: 'Control integral del hato ganadero — animales, producción, vacunación y reproducción.',
    start_url: '/dashboard',
    display: 'standalone',
    orientation: 'portrait-primary',
    background_color: '#0A0A0A',
    theme_color: '#00D26A',
    lang: 'es-CO',
    categories: ['business', 'productivity', 'agriculture'],
    icons: [
      {
        src: '/icons/icon.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'any',
      },
      {
        src: '/icons/icon-maskable.svg',
        sizes: 'any',
        type: 'image/svg+xml',
        purpose: 'maskable',
      },
    ],
  };
}
