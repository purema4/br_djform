import { ArtistRegistrationForm } from "@/components/artist-registration-form"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Markdown } from "@/components/markdown"
import Image from "next/image"

const siteDescription = process.env.NEXT_PUBLIC_SITE_DESCRIPTION || ""
const siteTitle = process.env.NEXT_PUBLIC_SITE_TITLE || ""
const siteLogo = process.env.NEXT_PUBLIC_SITE_LOGOS || "/logo.png"

export default function Home() {
  return (
    <main className="min-h-screen bg-background py-8 px-4">
      <div className="max-w-2xl mx-auto">
        <Card>
          <CardHeader className="space-y-1">
            <div className="grid gap-4 place-items-center grid-cols-4">
              { siteLogo.split(",").map((logo, index) => (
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
                <Markdown content={siteTitle} />
              </CardTitle>
              <CardDescription className="text-pretty">
                <Markdown content={siteDescription} />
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
