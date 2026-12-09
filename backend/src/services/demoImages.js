import fs from 'fs';
import path from 'path';
import { env } from '../config/env.js';

const DEMO_SVGS = {
  'demo-id-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <defs><linearGradient id="bg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0f172a"/><stop offset="100%" stop-color="#1e293b"/></linearGradient></defs>
    <rect width="400" height="280" fill="url(#bg1)"/>
    <rect x="65" y="55" width="270" height="170" rx="14" fill="#f8fafc" stroke="#3b82f6" stroke-width="3"/>
    <rect x="65" y="55" width="270" height="42" rx="14" fill="#1d4ed8"/>
    <text x="85" y="82" fill="#ffffff" font-family="Arial,sans-serif" font-size="14" font-weight="bold">METRO UNIVERSITY ID</text>
    <rect x="85" y="114" width="64" height="76" rx="8" fill="#cbd5e1"/>
    <circle cx="117" cy="138" r="16" fill="#64748b"/>
    <path d="M95 182 C95 162, 139 162, 139 182" fill="#64748b"/>
    <rect x="166" y="118" width="130" height="12" rx="4" fill="#334155"/>
    <rect x="166" y="140" width="95" height="9" rx="4" fill="#64748b"/>
    <rect x="166" y="158" width="110" height="9" rx="4" fill="#94a3b8"/>
    <rect x="285" y="182" width="32" height="24" rx="4" fill="#eab308"/>
    <path d="M200 20 L200 55" stroke="#60a5fa" stroke-width="10" stroke-linecap="round"/>
  </svg>`,

  'demo-id-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <defs><linearGradient id="bg2" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#0f172a"/></linearGradient></defs>
    <rect width="400" height="280" fill="url(#bg2)"/>
    <g transform="rotate(-6 200 140)">
      <rect x="68" y="60" width="264" height="164" rx="14" fill="#f1f5f9" stroke="#60a5fa" stroke-width="3"/>
      <rect x="68" y="60" width="264" height="40" rx="14" fill="#1e40af"/>
      <text x="86" y="86" fill="#ffffff" font-family="Arial,sans-serif" font-size="13" font-weight="bold">UNIVERSITY STUDENT CARD</text>
      <rect x="86" y="116" width="60" height="72" rx="6" fill="#cbd5e1"/>
      <circle cx="116" cy="140" r="14" fill="#64748b"/>
      <rect x="162" y="122" width="128" height="11" rx="4" fill="#1e293b"/>
      <rect x="162" y="142" width="90" height="8" rx="4" fill="#64748b"/>
      <circle cx="300" cy="192" r="10" fill="#8b5cf6" opacity="0.85"/>
    </g>
    <path d="M196 18 L204 58" stroke="#3b82f6" stroke-width="9" stroke-linecap="round"/>
  </svg>`,

  'demo-earbuds-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <rect width="400" height="280" fill="#0f172a"/>
    <rect x="125" y="62" width="150" height="156" rx="42" fill="#f8fafc" stroke="#38bdf8" stroke-width="4"/>
    <line x1="125" y1="112" x2="275" y2="112" stroke="#cbd5e1" stroke-width="3"/>
    <circle cx="200" cy="134" r="5" fill="#22c55e"/>
    <rect x="150" y="158" width="100" height="32" rx="10" fill="#1e293b"/>
    <text x="166" y="179" fill="#e2e8f0" font-family="Arial,sans-serif" font-size="11" font-weight="bold">CASE + PODS</text>
  </svg>`,

  'demo-earbuds-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <rect width="400" height="280" fill="#0b132b"/>
    <rect x="130" y="65" width="140" height="148" rx="38" fill="#ffffff" stroke="#8b5cf6" stroke-width="4"/>
    <line x1="130" y1="114" x2="270" y2="114" stroke="#94a3b8" stroke-width="3"/>
    <circle cx="200" cy="134" r="5" fill="#eab308"/>
    <polygon points="236,162 246,182 226,182" fill="#3b82f6"/>
    <text x="155" y="198" fill="#475569" font-family="Arial,sans-serif" font-size="10">SILICONE SLEEVE</text>
  </svg>`,

  'demo-backpack-lost.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <rect width="400" height="280" fill="#0f172a"/>
    <path d="M168 55 C168 35, 232 35, 232 55" fill="none" stroke="#60a5fa" stroke-width="10"/>
    <rect x="120" y="55" width="160" height="185" rx="32" fill="#1e3a8a" stroke="#60a5fa" stroke-width="3"/>
    <rect x="142" y="138" width="116" height="82" rx="16" fill="#172554" stroke="#3b82f6" stroke-width="2"/>
    <line x1="150" y1="154" x2="250" y2="154" stroke="#93c5fd" stroke-width="3"/>
    <circle cx="165" cy="96" r="10" fill="#f59e0b"/>
    <rect x="195" y="84" width="60" height="22" rx="6" fill="#3b82f6"/>
  </svg>`,

  'demo-backpack-found.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <rect width="400" height="280" fill="#111827"/>
    <path d="M170 58 C170 38, 230 38, 230 58" fill="none" stroke="#8b5cf6" stroke-width="10"/>
    <rect x="122" y="58" width="156" height="180" rx="30" fill="#1e40af" stroke="#a78bfa" stroke-width="3"/>
    <rect x="144" y="140" width="112" height="78" rx="14" fill="#1e3a8a" stroke="#60a5fa" stroke-width="2"/>
    <line x1="152" y1="155" x2="248" y2="155" stroke="#bfdbfe" stroke-width="3"/>
    <circle cx="168" cy="98" r="9" fill="#fbbf24"/>
  </svg>`,

  'demo-bottle-recovered.svg': `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 280">
    <rect width="400" height="280" fill="#0f172a"/>
    <rect x="172" y="38" width="56" height="26" rx="6" fill="#334155"/>
    <rect x="155" y="64" width="90" height="176" rx="22" fill="#0284c7" stroke="#38bdf8" stroke-width="3"/>
    <rect x="165" y="118" width="70" height="44" rx="8" fill="#0f172a" opacity="0.5"/>
    <text x="174" y="145" fill="#e0f2fe" font-family="Arial,sans-serif" font-size="12" font-weight="bold">HYDRO</text>
  </svg>`,
};

export function ensureDemoImages() {
  fs.mkdirSync(env.uploadsDir, { recursive: true });
  for (const [filename, svg] of Object.entries(DEMO_SVGS)) {
    const target = path.join(env.uploadsDir, filename);
    if (!fs.existsSync(target)) {
      fs.writeFileSync(target, svg, 'utf-8');
    }
  }
}
