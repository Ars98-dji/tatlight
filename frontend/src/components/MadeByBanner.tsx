import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';

// "Site réalisé par Arsène Djivoedo" card, shared by Luxe Agency, L'Excellence and TatLight.
// Self-contained (own FR/EN texts, neutral colours) so the same file works in every project.

const PORTFOLIO = 'https://arsene-djivoedo.vercel.app';
const WHATSAPP = '22943448619';
const STORAGE_KEY = 'madeby_dismissed_at';
const HIDE_FOR_MS = 7 * 24 * 60 * 60 * 1000;

const TEXT = {
    fr: {
        title: 'Site réalisé par Arsène Djivoedo',
        body: 'Vous voulez un site comme celui-ci pour votre activité ?',
        whatsapp: 'Discuter sur WhatsApp',
        portfolio: 'Voir ses réalisations',
        close: 'Fermer',
        message: (site: string) => `Bonjour Arsène, j'ai vu le site ${site} que vous avez réalisé et j'aimerais un site pour mon activité.`,
    },
    en: {
        title: 'Website built by Arsène Djivoedo',
        body: 'Want a website like this one for your business?',
        whatsapp: 'Chat on WhatsApp',
        portfolio: 'See his work',
        close: 'Close',
        message: (site: string) => `Hello Arsène, I saw the ${site} website you built and I would like a website for my business.`,
    },
};

function recentlyDismissed() {
    const at = Number(localStorage.getItem(STORAGE_KEY) || 0);
    return Date.now() - at < HIDE_FOR_MS;
}

export default function MadeByBanner({ siteName, hideOn }: { siteName: string; hideOn?: RegExp }) {
    const { i18n } = useTranslation();
    const { pathname } = useLocation();
    const [visible, setVisible] = useState(false);
    const text = i18n.language?.startsWith('en') ? TEXT.en : TEXT.fr;

    useEffect(() => {
        if (recentlyDismissed()) return;
        const timer = window.setTimeout(() => setVisible(true), 3500);
        return () => window.clearTimeout(timer);
    }, []);

    if (!visible || (hideOn && hideOn.test(pathname))) return null;

    const dismiss = () => {
        localStorage.setItem(STORAGE_KEY, String(Date.now()));
        setVisible(false);
    };

    return (
        <aside
            aria-label={text.title}
            className="fixed bottom-3 left-3 right-3 z-40 rounded-xl border border-white/10 bg-neutral-900 p-4 text-white shadow-2xl sm:right-auto sm:bottom-5 sm:left-5 sm:max-w-sm"
        >
            <button
                type="button"
                onClick={dismiss}
                aria-label={text.close}
                className="absolute right-2 top-2 rounded-md p-1.5 text-neutral-400 hover:bg-white/10 hover:text-white"
            >
                <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
                    <path d="M3 3l8 8M11 3l-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                </svg>
            </button>
            <p className="pr-6 text-sm font-semibold">{text.title}</p>
            <p className="mt-1 text-sm text-neutral-300">{text.body}</p>
            <div className="mt-3 flex flex-wrap gap-2">
                <a
                    href={`https://wa.me/${WHATSAPP}?text=${encodeURIComponent(text.message(siteName))}`}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-neutral-900 hover:bg-neutral-200"
                >
                    {text.whatsapp}
                </a>
                <a
                    href={PORTFOLIO}
                    target="_blank"
                    rel="noopener"
                    className="inline-flex items-center rounded-full border border-white/25 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/10"
                >
                    {text.portfolio}
                </a>
            </div>
        </aside>
    );
}
