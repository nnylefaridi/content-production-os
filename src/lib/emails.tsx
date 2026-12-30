import { Body, Button, Container, Head, Heading, Hr, Html, Img, Link, Preview, Text } from "@react-email/components";
import type { ReactNode } from "react";

const font = "-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif";

function Layout({ preview, title, agency, children }: { preview: string; title: string; agency: string; children: ReactNode }) {
  return (
    <Html lang="en"><Head /><Preview>{preview}</Preview>
      <Body style={{ background: "#f6f6f5", fontFamily: font, padding: "32px 12px" }}>
        <Container style={{ background: "#fff", borderRadius: 10, padding: 32, maxWidth: 520 }}>
          <Heading as="h1" style={{ fontSize: 22, margin: "0 0 16px", color: "#111111" }}>{title}</Heading>
          {children}
          <Hr style={{ margin: "28px 0 12px", borderColor: "#eee" }} />
          <Text style={{ color: "#8a8a87", fontSize: 13, margin: 0 }}>{agency}</Text>
        </Container>
      </Body></Html>
  );
}
const P = ({ children }: { children: ReactNode }) => <Text style={{ fontSize: 15, lineHeight: "24px", color: "#444444" }}>{children}</Text>;
const Cta = ({ href, children }: { href: string; children: ReactNode }) => (
  <Button href={href} style={{ background: "#111111", color: "#fff", borderRadius: 7, padding: "11px 18px", fontSize: 15, fontWeight: 600 }}>{children}</Button>
);

export const LoginEmail = ({ url, agency = "Content OS" }: { url: string; agency?: string }) => (
  <Layout preview="Your login link" title="Log in" agency={agency}>
    <P>Click the button to log in. The link works once and expires in 1 hour.</P><Cta href={url}>Log in</Cta>
    <P>If you didn&apos;t ask for this, you can ignore it.</P>
  </Layout>
);
export const ConfirmEmail = ({ url }: { url: string }) => (
  <Layout preview="Confirm your email" title="Confirm your email" agency="Content OS">
    <P>One click and your agency workspace is ready.</P><Cta href={url}>Confirm email</Cta>
  </Layout>
);
export const InviteEmail = ({ url, agency }: { url: string; agency: string }) => (
  <Layout preview={`Join ${agency}`} title={`You've been invited to ${agency}`} agency={agency}>
    <P>Log in with this email address to join the workspace.</P><Cta href={url}>Open the workspace</Cta>
  </Layout>
);
export const PortalInviteEmail = ({ url, agency }: { url: string; agency: string }) => (
  <Layout preview="Your client portal" title="Your client portal is ready" agency={agency}>
    <P>Review and approve content, see your calendar and check results in one place. Log in with this email address.</P>
    <Cta href={url}>Open your portal</Cta>
  </Layout>
);
export const WelcomeEmail = ({ name, agency, message, formUrl, portalUrl }: { name: string; agency: string; message?: string | null; formUrl: string; portalUrl: string }) => (
  <Layout preview="Next steps to get started" title={`Welcome on board, ${name}!`} agency={agency}>
    <P>{message || `Thanks for your payment. We're excited to start working with you. Here are your next steps.`}</P>
    <P><b>1. Fill in the onboarding form.</b> It takes about 20 minutes, and everything we make for you builds on it.</P>
    <Cta href={formUrl}>Fill in the form</Cta>
    <P><b>2. Open your client portal.</b> You&apos;ll approve content and follow results there: <Link href={portalUrl}>{portalUrl}</Link></P>
  </Layout>
);
export const ReviewEmail = ({ count, agency, portalUrl }: { count: number; agency: string; portalUrl: string }) => (
  <Layout preview="Content is waiting for your approval" title={count === 1 ? "1 piece of content needs your approval" : `${count} pieces of content need your approval`} agency={agency}>
    <P>Approve it, or tell us what to change.</P><Cta href={portalUrl}>Review content</Cta>
  </Layout>
);
/** An invisible image: loading it tells us the email was opened. */
const Pixel = ({ src }: { src?: string }) => (src ? <Img src={src} width="1" height="1" alt="" /> : null);
export const MeetingEmail = ({ name, what, when, url, agency }: { name?: string | null; what: string; when: string; url?: string | null; agency: string }) => (
  <Layout preview={`${what}, ${when}`} title={`${what} with ${agency}`} agency={agency}><P>Hi{name ? ` ${name.trim().split(" ")[0]}` : ""}, we have a call planned.</P><P><b>{when}</b></P>{url ? <Cta href={url}>Join the call</Cta> : <P>We&apos;ll send you the call link before we start.</P>}<P>Need another time? Just reply to this email.</P></Layout>
);
export const ReminderEmail = ({ title, text, button, url, agency, pixel }: { title: string; text: string; button: string; url: string; agency: string; pixel?: string }) => (
  <Layout preview={text} title={title} agency={agency}><P>{text}</P><Cta href={url}>{button}</Cta><P>Questions? Just reply to this email.</P><Pixel src={pixel} /></Layout>
);
export const ContractEmail = ({ name, agency, monthly, dueNow, url, pixel }: { name: string; agency: string; monthly: string; dueNow?: string; url: string; pixel: string }) => (
  <Layout preview="Read it and sign online" title="Your agreement is ready to sign" agency={agency}>
    <P>Hi {name}, here is your agreement with {agency} for {monthly} a month.{dueNow ? ` ${dueNow} is due when you sign.` : ""} Reading and signing takes about two minutes.</P><Cta href={url}>Read and sign</Cta>
    <P>Something not right? Just reply to this email before you sign.</P><Pixel src={pixel} />
  </Layout>
);
export const NoticeEmail = ({ agency, title, text, url }: { agency: string; title: string; text: string; url: string }) => (
  <Layout preview={text} title={title} agency={agency}><P>{text}</P><Cta href={url}>Open in Content OS</Cta></Layout>
);
