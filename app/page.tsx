import { ArtistRegistrationForm } from "@/components/artist-registration-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import Image from "next/image"
export default function Home() {
  return (
    <main className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader className="space-y-1">
            <div className="grid gap-4 place-items-center grid-cols-4">
              {["/logo.png"].map((logo, index) => (
                <Image
                  key={index}
                  src={logo}
                  alt="Divertissement Technonacht Logo"
                  width={360}
                  height={360}
                />
              ))}
            </div>
            <div className="space-y-1 text-center">
              <CardTitle className="text-2xl font-bold text-balance">
                Berlin Records | OUTKZT Artist Registration Form
              </CardTitle>
              <CardDescription className="text-pretty">
                Complete this form to register for an upcoming event. All fields marked with{" "}
                <span className="text-destructive">*</span> are required. Please ensure your
                EPK link is up to date and your payment email is correct for receiving payments.
                The data collected will be stored securly on google's cloud and shall be only access by authorized admins.
                No data collected will ever be shared to third partners.
              </CardDescription>
            </div>
          </CardHeader>
          <CardContent>
            <ArtistRegistrationForm />
          </CardContent>
        </Card>
      </div>
    </main>
  )
}
