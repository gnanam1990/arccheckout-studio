import { StatusBadge } from "@/components/status-badge";
import { PageHeader } from "@/components/page-header";

export const metadata = { title: "Settings" };

function SettingsSection({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-card-lg border border-border bg-surface p-6 shadow-sm shadow-black/[0.02]">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold">{title}</h2>
          <p className="mt-1 text-sm text-muted">{description}</p>
        </div>
        <StatusBadge status="coming-soon">Coming later</StatusBadge>
      </div>
      <fieldset
        disabled
        aria-label={title}
        className="mt-5 space-y-4 opacity-70"
      >
        {children}
      </fieldset>
    </section>
  );
}

function DisabledField({
  label,
  value,
  type = "text",
}: {
  label: string;
  value: string;
  type?: string;
}) {
  return (
    <label className="block">
      <span className="text-xs font-medium text-muted">{label}</span>
      <input
        type={type}
        defaultValue={value}
        className="mt-1.5 h-10 w-full rounded-lg border border-border bg-surface-2 px-3 text-sm text-foreground focus-visible:outline-none"
      />
    </label>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-8">
      <PageHeader
        title="Settings"
        description="Manage your merchant profile, branding, and integration preferences."
        actions={
          <StatusBadge status="coming-soon">
            All controls coming later
          </StatusBadge>
        }
      />

      <SettingsSection
        title="Business profile"
        description="Public merchant details shown on your hosted checkout pages."
      >
        <DisabledField label="Business name" value="Acme Store" />
        <DisabledField
          label="Support email"
          value="support@example.com"
          type="email"
        />
        <DisabledField label="Website" value="https://example.com" />
      </SettingsSection>

      <SettingsSection
        title="Branding"
        description="Colors and assets that style your checkout experience."
      >
        <DisabledField label="Brand color" value="#6d5ef6" />
        <div>
          <span className="text-xs font-medium text-muted">Logo</span>
          <div className="mt-1.5 flex h-10 items-center rounded-lg border border-border bg-surface-2 px-3 text-sm text-muted">
            No logo uploaded
          </div>
        </div>
      </SettingsSection>

      <SettingsSection
        title="Checkout preferences"
        description="Defaults applied to new hosted checkout pages."
      >
        <DisabledField label="Default currency" value="USDC" />
        <DisabledField
          label="Session expiry (minutes)"
          value="30"
          type="number"
        />
        <DisabledField
          label="Success URL"
          value="https://example.com/success"
        />
      </SettingsSection>

      <SettingsSection
        title="Developer settings"
        description="API keys and integration configuration."
      >
        <DisabledField label="Publishable key" value="pk_test_••••••••" />
        <DisabledField
          label="Secret key"
          value="sk_test_••••••••"
          type="password"
        />
        <DisabledField
          label="Webhook signing secret"
          value="whsec_••••••••"
          type="password"
        />
      </SettingsSection>

      <SettingsSection
        title="Security"
        description="Access control and account protection."
      >
        <DisabledField label="Two-factor authentication" value="Disabled" />
        <DisabledField label="Allowed IP range" value="0.0.0.0/0" />
      </SettingsSection>
    </div>
  );
}
