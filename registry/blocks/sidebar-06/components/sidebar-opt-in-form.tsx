import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { SidebarInput } from "@/components/ui/sidebar";

// Based on shadcn/ui sidebar-06 (MIT, https://ui.shadcn.com), base-nova style, fetched 2026-11-18.
// The studio letter's sign-up, a card at the sidebar's foot. Stock flattens its card and recolours
// its button; here the card is drawn flat already and the button keeps its own ink. With
// `onSubscribe` the button submits the form, which hands it the email instead of submitting.

export function SidebarOptInForm({
  title = "Get the studio letter",
  description = "Opt in for new chapters and news from the studio, once a week.",
  placeholder = "Email",
  submitLabel = "Subscribe",
  onSubscribe,
}: {
  /**
   * The card's title, which also names the form.
   * @default "Get the studio letter"
   */
  title?: string;
  /** The line under the title. @default the sample letter's */
  description?: string;
  /**
   * The email field's placeholder.
   * @default "Email"
   */
  placeholder?: string;
  /**
   * The button's text.
   * @default "Subscribe"
   */
  submitLabel?: string;
  /** Called with the email when the form is submitted, in place of the browser's submission. */
  onSubscribe?: (email: string) => void;
}) {
  return (
    <Card className="gap-2 py-4">
      <CardHeader className="px-4">
        <CardTitle className="text-sm">{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className="px-4">
        <form
          aria-label={title}
          onSubmit={
            onSubscribe
              ? (event) => {
                  event.preventDefault();
                  onSubscribe(event.currentTarget.querySelector("input")?.value ?? "");
                }
              : undefined
          }
        >
          <div className="grid gap-2.5">
            <SidebarInput type="email" placeholder={placeholder} />
            <Button className="w-full" {...(onSubscribe ? { type: "submit" as const } : {})}>
              {submitLabel}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
