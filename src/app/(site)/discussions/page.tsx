import type { Metadata } from "next";
import { ChatRoom } from "@/components/site/ChatRoom";
import { PageHeader } from "@/components/site/PageHeader";
import { Section } from "@/components/site/Section";

export const metadata: Metadata = { title: "Discussions · NiMechESa FUNAAB" };

export default function DiscussionsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Community"
        title="Discussions"
        lead="Ask questions and share feedback with the department."
      />
      <Section>
        <ChatRoom />
      </Section>
    </>
  );
}
