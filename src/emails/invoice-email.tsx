import {
  Html,
  Head,
  Preview,
  Body,
  Container,
  Section,
  Text,
  Button,
  Hr,
} from '@react-email/components'

export type InvoiceEmailProps = {
  businessName: string
  customerName: string
  invoiceNumber: string
  amountDue: string
  dueDate: string
  publicUrl: string
}

export function InvoiceEmail({
  businessName,
  customerName,
  invoiceNumber,
  amountDue,
  dueDate,
  publicUrl,
}: InvoiceEmailProps) {
  return (
    <Html>
      <Head />
      <Preview>{`Invoice ${invoiceNumber} from ${businessName} — ${amountDue} due`}</Preview>
      <Body style={{ backgroundColor: '#f8fafc', fontFamily: 'Arial, sans-serif' }}>
        <Container
          style={{
            backgroundColor: '#ffffff',
            borderRadius: 12,
            margin: '24px auto',
            maxWidth: 480,
            padding: 32,
          }}
        >
          <Text style={{ fontSize: 18, fontWeight: 'bold', color: '#0f172a' }}>
            {businessName}
          </Text>
          <Text style={{ color: '#334155', fontSize: 14 }}>
            Hi {customerName},
          </Text>
          <Text style={{ color: '#334155', fontSize: 14 }}>
            Please find invoice <strong>{invoiceNumber}</strong> for{' '}
            <strong>{amountDue}</strong>, due on {dueDate}. The PDF is attached.
          </Text>
          <Section style={{ textAlign: 'center', margin: '24px 0' }}>
            <Button
              href={publicUrl}
              style={{
                backgroundColor: '#4f46e5',
                borderRadius: 8,
                color: '#ffffff',
                fontSize: 14,
                fontWeight: 'bold',
                padding: '12px 24px',
                textDecoration: 'none',
              }}
            >
              View &amp; pay invoice
            </Button>
          </Section>
          <Text style={{ color: '#64748b', fontSize: 12 }}>
            Or open this link: {publicUrl}
          </Text>
          <Hr style={{ borderColor: '#e2e8f0', margin: '20px 0' }} />
          <Text style={{ color: '#94a3b8', fontSize: 11 }}>
            Sent by {businessName} via InvoiceWala.
          </Text>
        </Container>
      </Body>
    </Html>
  )
}
