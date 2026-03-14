import Head from 'next/head';
import dynamic from 'next/dynamic';

const Calendar = dynamic(() => import('../components/Calendar'), { ssr: false });

export default function Home() {
  return (
    <>
      <Head>
        <title>ebbflo</title>
        <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover" />
      </Head>
      <Calendar />
    </>
  );
}
