import { Html, Head, Main, NextScript } from 'next/document';

export default function Document() {
  return (
    <Html lang="en">
      <Head>
        <meta charSet="utf-8" />
        <meta name="description" content="ebbflo — a biological rhythm calendar" />
        <meta name="theme-color" content="#111009" />
        <link rel="manifest" href="/manifest.json" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ebbflo" />
        <link rel="apple-touch-icon" href="/icon-512.png" />
        <link rel="apple-touch-startup-image" href="/splash-828x1792.png"
          media="(device-width:414px) and (device-height:896px) and (-webkit-device-pixel-ratio:2)" />
        <link rel="apple-touch-startup-image" href="/splash-1170x2532.png"
          media="(device-width:390px) and (device-height:844px) and (-webkit-device-pixel-ratio:3)" />
      </Head>
      <body>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
