import React from 'react';
import { Capacitor } from '@capacitor/core';
import { Browser } from '@capacitor/browser';
import MainLogo from '../assets/icons/solodiary_icon.ico';

interface FooterProps {
  isFull: boolean;
}

const Footer: React.FC<FooterProps> = ({ isFull }) => {
  const currentYear = new Date().getFullYear();

  const socialLinks = [
    {
      name: 'GitHub',
      url: 'https://github.com/rajprajapati2001',
      icon: (
        <svg
          className="w-5 h-5 text-gray-800 dark:text-gray-200"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M15 22v-4a4.8 4.8 0 0 0-1-3.5c3 0 6-2 6-5.5.08-1.25-.27-2.48-1-3.5.28-1.15.28-2.35 0-3.5 0 0-1 0-3 1.5-2.64-.5-5.36-.5-8 0C6 2 5 2 5 2c-.3 1.15-.3 2.35 0 3.5A5.403 5.403 0 0 0 4 9c0 3.5 3 5.5 6 5.5-.39.49-.68 1.05-.85 1.65-.17.6-.22 1.23-.15 1.85v4" />
          <path d="M9 18c-4.51 2-5-2-7-2" />
        </svg>
      ),
    },
    {
      name: 'Instagram',
      url: 'https://www.instagram.com/raj_pankaj_prajapati',
      icon: (
        <svg
          className="w-5 h-5 fill-current text-pink-500"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3Z" />
        </svg>
      ),
    },
    {
      name: 'Gmail',
      url: 'mailto:rp5876907@gmail.com',
      icon: (
        <svg
          className="w-5 h-5 text-red-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="2" y="4" width="20" height="16" rx="2" />
          <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
        </svg>
      ),
    },
{
      name: 'Telegram',
      url: 'https://t.me/raj_prajapati14022001',
      icon: (
        <svg
          className="w-5 h-5 text-sky-500"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M22 3 2.5 10.6c-.8.3-.75 1.45.05 1.72l4.75 1.6 1.85 5.45c.25.75 1.2.95 1.72.35l2.55-2.85 4.85 3.55c.65.48 1.55.12 1.72-.65L23.4 4.35c.18-.82-.62-1.58-1.4-1.35Z" />
          <path d="m7.3 14.32 15.1-10.8-11.2 12.6" />
          <path d="m11.2 16.12-.35 3.25" />
        </svg>
      ),
    },
    {
      name: 'Facebook',
      url: 'https://www.facebook.com',
      icon: (
        <svg
          className="w-5 h-5 text-blue-600"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M13.5 22v-8.2h2.7l.4-3.2h-3.1V8.5c0-.9.3-1.6 1.6-1.6h1.7V4c-.3 0-1.3-.1-2.5-.1-2.5 0-4.2 1.5-4.2 4.3v2.4H8v3.2h2.8V22h2.7Z" />
        </svg>
      ),
    },
    {
      name: 'WhatsApp',
      url: 'https://wa.me/+916353636344',
      icon: (
        <svg
          className="w-5 h-5 fill-current text-emerald-500"
          viewBox="0 0 24 24"
          aria-hidden="true"
        >
          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51l-.57-.01c-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.003-5.45 4.437-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.888 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z" />
        </svg>
      ),
    },
  ];

  // Function to handle links natively in Android/iOS
  const handleLink = async (e: React.MouseEvent, url: string) => {
    e.preventDefault();

    const isNative = Capacitor.isNativePlatform();

    if (url.startsWith('http')) {
      if (isNative) {
        await Browser.open({ url });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
      }
    } else {
      window.location.href = url;
    }
  };

  if (!isFull) {
    return (
      <footer className="py-4 border-t border-gray-200 dark:border-slate-800 text-center no-print">
        <p className="text-[8px] font-bold text-gray-500 dark:text-slate-500 uppercase tracking-[0.2em]">
          &copy; {currentYear} • SoloDiary @ Raj Prajapati.
        </p>
      </footer>
    );
  }

  return (
    <footer className="mt-12 border-t border-gray-100 dark:border-slate-800 bg-gradient-to-b from-white/50 dark:from-slate-900/50 to-slate-900/50 dark:to-slate-950 backdrop-blur-sm no-print rounded-t-[3rem]">
      <div className="max-w-7xl mx-auto px-5 md:py-10 py-7">
        <div className="md:pb-8 md:pl-2 md:pr-2 flex flex-col md:flex-row justify-between items-center gap-8 border-b border-gray-100 dark:border-slate-800 mb-8">
          <div className="flex items-center gap-4 group cursor-default">
            {/* Logo Container with Tilt Effect */}
            <div className="w-14 h-14 rounded-2xl bg-[#0A2647] flex items-center justify-center border-2 border-blue-400 shadow-xl transition-all duration-300 group-hover:rotate-6 group-hover:scale-105">
              <img
                src={MainLogo}
                alt="SoloDiary Logo"
                className="h-10 w-10 object-contain"
              />
            </div>

            {/* Text Content */}
            <div className="text-left">
              <h3 className="text-2xl font-black text-gray-900 dark:text-white tracking-tighter uppercase leading-none mb-1">
                SoloDiary
              </h3>

              {/* Primary Tagline */}
              <p className="text-[10px] font-bold dark:text-blue-400 uppercase tracking-[0.2em] leading-none mb-1">
                <span className="text-blue-500">Think. </span>
                <span className="text-green-500">Write. </span>
                <span className="text-pink-500">Grow.</span>
              </p>

              {/* Secondary Privacy Tagline */}
              <p className="text-[9px] font-medium text-gray-500 dark:text-gray-400 italic">
                Where your stories stay yours.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-3 bg-gray-50 dark:bg-slate-800/50 p-2 md:mb-0 mb-4 rounded-[2rem] border border-gray-100 dark:border-slate-700">
            {socialLinks.map((link) => (
              <a
                key={link.name}
                href={link.url}
                onClick={(e) => handleLink(e, link.url)}
                className="w-10 h-10 md:w-11 md:h-11 rounded-full bg-white dark:bg-slate-900 shadow-sm transition-all duration-200 hover:scale-110 hover:shadow-md flex items-center justify-center"
                aria-label={link.name}
                title={link.name}
              >
                {link.icon}
              </a>
            ))}
          </div>
        </div>

        <div className="text-center">
          <p className="md:text-[10px] text-[8px] font-black text-gray-700 dark:text-slate-500 uppercase tracking-[0.3em] leading-relaxed">
            &copy; {currentYear} • SoloDiary @{' '}
            <span className="text-blue-600">
              Raj Prajapati
              <br />
            </span>
            All rights reserved
          </p>
        </div>
      </div>
    </footer>
  );
};

export default Footer;