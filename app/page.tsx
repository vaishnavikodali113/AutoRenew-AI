'use client';
import { useState } from 'react';
import Navbar from '@/components/Navbar';
import HeroSection from '@/components/HeroSection';
import AgentCards from '@/components/AgentCards';
import InteractiveChatDemo from '@/components/InteractiveChatDemo';
import RoiCalculator from '@/components/RoiCalculator';
import SubscriberTable from '@/components/SubscriberTable';
import SubscriberModal from '@/components/SubscriberModal';

export default function Home() {
  const [selectedSubId, setSelectedSubId] = useState<string | null>(null);

  return (
    <main>
      <Navbar />
      <HeroSection />
      <AgentCards />
      <InteractiveChatDemo />
      <RoiCalculator />
      <SubscriberTable onSelectSubscriber={id => setSelectedSubId(id)} />
      <SubscriberModal subscriberId={selectedSubId} onClose={() => setSelectedSubId(null)} />
    </main>
  );
}
