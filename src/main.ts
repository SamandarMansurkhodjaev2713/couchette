import { common } from './ui/common';

const page = document.documentElement.dataset.page;
common();
if (page === 'home') void import('./ui/night').then((m) => m.night());
if (page === 'booking') void import('./ui/booking').then((m) => m.booking());
if (page === 'missing') void import('./ui/lost').then((m) => m.lost());
