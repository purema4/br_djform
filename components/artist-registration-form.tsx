"use client"

import React from "react"
import HCaptcha from "@hcaptcha/react-hcaptcha"
import { useAsyncRateLimitedCallback } from "@tanstack/react-pacer"

import { useState, useEffect } from "react"
import { format } from "date-fns"
import { CalendarIcon, Upload, X } from "lucide-react"
import useSWR from "swr"

import { cn } from "@/lib/utils"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Calendar } from "@/components/ui/calendar"
import { Checkbox } from "@/components/ui/checkbox"
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

import type { Event } from "@/types/events"
import { FormData } from "@/types/formdata"
import { submitForm } from "@/app/actions/submitForm"
import { toast } from "sonner"
import { resizeImage } from "@/lib/image/resizeImage"
import { ImageDecodeError, ImageTooLargeError } from "@/lib/image/compressImage"



interface FormErrors {
  firstName?: string
  lastName?: string
  artistName?: string
  eventName?: string
  dateOfBirth?: string
  email?: string
  paymentEmail?: string
  epkLink?: string,
  fileImage?: string,
  captchaToken?: string
}


const initialFormData: FormData = {
  firstName: "",
  lastName: "",
  artistName: "",
  eventName: "",
  dateOfBirth: new Date(),
  email: "",
  paymentEmail: "",
  epkLink: "",
  hospitality: "",
  fileImage: undefined,
  captchaToken: "",
}

export function ArtistRegistrationForm() {
  const [formData, setFormData] = useState<FormData>(initialFormData)
  const [errors, setErrors] = useState<FormErrors>({})
  const [sameAsEmail, setSameAsEmail] = useState(true)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [submitSuccess, setSubmitSuccess] = useState(false)
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isProcessingImage, setIsProcessingImage] = useState(false)

  // Release the preview's object URL when it changes or the form unmounts.
  useEffect(() => {
    return () => {
      if (imagePreview?.startsWith("blob:")) URL.revokeObjectURL(imagePreview)
    }
  }, [imagePreview])
  const fileInputRef = React.useRef<HTMLInputElement>(null)
  const captchaRef = React.useRef<HCaptcha>(null)
  const rateLimitedSubmit = useAsyncRateLimitedCallback(
    async (formData: FormData) => {
      return await submitForm(formData)
    },
    {
      limit: 3,
      window: 60 * 1000,
      windowType: "fixed",
      onReject: (_data, rateLimiter) => {
        setIsSubmitting(false)
        toast.warning(`Rate limit reached. Try again in ${Math.floor(rateLimiter.getMsUntilNextWindow() / 1000)}ms`)
        rateLimiter.abort()
      },
      throwOnError: false
    }
  )

  const fetcher = (url: string) => fetch(url).then((res) => res.json())
  const { data: events, isLoading: eventsLoading } = useSWR<Event[]>(
    "/api/events",
    fetcher,
    {
      revalidateOnFocus: false,
      revalidateOnReconnect: false,
      dedupingInterval: 60000,
    }
  )

  // // Sync payment email when checkbox is checked
  // useEffect(() => {
  //   if (sameAsEmail) {
  //     setFormData((prev) => ({ ...prev, paymentEmail: prev.email }))
  //     setErrors((prev) => ({ ...prev, paymentEmail: undefined }))
  //   }
  // }, [sameAsEmail, formData.email])

  if(sameAsEmail && formData.paymentEmail !== formData.email) {
    setFormData((prev) => ({ ...prev, paymentEmail: prev.email }))
    setErrors((prev) => ({ ...prev, paymentEmail: undefined }))
  }

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    return emailRegex.test(email)
  }

  const validateUrl = (url: string): boolean => {
    try {
      new URL(url)
      return true
    } catch {
      return false
    }
  }

  const validateForm = (): boolean => {
    const newErrors: FormErrors = {}

    if (!formData.firstName.trim()) {
      newErrors.firstName = "First name is required"
    }

    if (!formData.lastName.trim()) {
      newErrors.lastName = "Last name is required"
    }

    if (!formData.artistName.trim()) {
      newErrors.artistName = "Artist name is required"
    }

    if (!formData.eventName) {
      newErrors.eventName = "Please select an event"
    }

    if (!formData.dateOfBirth) {
      newErrors.dateOfBirth = "Date of birth is required"
    }

    if (!formData.email.trim()) {
      newErrors.email = "Email is required"
    } else if (!validateEmail(formData.email)) {
      newErrors.email = "Please enter a valid email address"
    }

    if (!formData.paymentEmail.trim()) {
      newErrors.paymentEmail = "Payment email is required"
    } else if (!validateEmail(formData.paymentEmail)) {
      newErrors.paymentEmail = "Please enter a valid email address"
    }

    if (!formData.epkLink.trim()) {
      newErrors.epkLink = "EPK link is required"
    } else if (!validateUrl(formData.epkLink)) {
      newErrors.epkLink = "Please enter a valid URL (e.g., https://drive.google.com)"
    }

    // if (!formData.fileImage) {
    //   newErrors.fileImage = "Please enter you spotlight picture"
    // }

    if (!formData.captchaToken.trim()) {
      newErrors.captchaToken = "Please complete the captcha verification"
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault()

    if (!validateForm()) {
      return
    }

    setIsSubmitting(true)

    try {
      const response = await rateLimitedSubmit(formData)

      // undefined = rejected by the rate limiter (onReject already showed a toast). Not a success.
      if (!response) return

      if (!response.success) {
        toast.error("Unable to submit form\nPlease Contact the administrator.")
        console.error("error" in response ? response.error : response)
        return
      }

      setSubmitSuccess(true)
    } catch (error) {
      // Network failure or server crash: never show the success screen for an unsaved registration.
      toast.error("Unable to submit form\nPlease check your connection and try again.")
      console.error(error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleReset = () => {
    setFormData(initialFormData)
    setErrors({})
    setSameAsEmail(false)
    setSubmitSuccess(false)
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
    captchaRef.current?.resetCaptcha()
  }

  const handleInputChange = (field: keyof FormData, value: string | null) => {
    setFormData((prev) => ({ ...prev, [field]: value }))
    if (errors[field as keyof FormErrors]) {
      setErrors((prev) => ({ ...prev, [field]: undefined }))
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return

    if (!file.type.startsWith("image/") && file.type !== "") {
      setErrors((prev) => ({ ...prev, fileImage: "Please choose an image file" }))
      return
    }

    // Any size is accepted: the picture is shrunk in a Web Worker before upload.
    setIsProcessingImage(true)
    setErrors((prev) => ({ ...prev, fileImage: undefined }))
    try {
      const resized = await resizeImage(file)
      setFormData((prev) => ({ ...prev, fileImage: resized }))
      setImagePreview(URL.createObjectURL(resized))
    } catch (error) {
      setFormData((prev) => ({ ...prev, fileImage: undefined }))
      setImagePreview(null)
      if (fileInputRef.current) fileInputRef.current.value = ""
      const message =
        error instanceof ImageDecodeError || error instanceof ImageTooLargeError
          ? error.message
          : "Unable to process this image. Please try another one."
      setErrors((prev) => ({ ...prev, fileImage: message }))
    } finally {
      setIsProcessingImage(false)
    }
  }

  const handleRemoveImage = () => {
    handleInputChange("fileImage", null)
    setImagePreview(null)
    setErrors((prev) => ({ ...prev, fileImage: undefined }))
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }


  if (submitSuccess) {
    return (
      <div className="text-center space-y-4 py-8">
        <div className="mx-auto w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center">
          <svg
            className="w-8 h-8 text-primary"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M5 13l4 4L19 7"
            />
          </svg>
        </div>
        <h2 className="text-2xl font-semibold text-foreground">
          Registration Submitted!
        </h2>
        <p className="text-muted-foreground">
          Thank you for your registration,{" "}
          <span className="font-medium text-foreground">
            {formData.artistName}
          </span>
          . We&apos;ll be in touch soon.
        </p>
        <Button onClick={handleReset} variant="outline">
          Submit Another Registration
        </Button>
      </div>
    )
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Name Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="space-y-2">
          <Label htmlFor="firstName">
            First Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="firstName"
            type="text"
            placeholder="John"
            value={formData.firstName}
            onChange={(e) => handleInputChange("firstName", e.target.value)}
            aria-invalid={!!errors.firstName}
            aria-describedby={errors.firstName ? "firstName-error" : undefined}
          />
          {errors.firstName && (
            <p id="firstName-error" className="text-sm text-destructive">
              {errors.firstName}
            </p>
          )}
        </div>

        <div className="space-y-2">
          <Label htmlFor="lastName">
            Last Name <span className="text-destructive">*</span>
          </Label>
          <Input
            id="lastName"
            type="text"
            placeholder="Doe"
            value={formData.lastName}
            onChange={(e) => handleInputChange("lastName", e.target.value)}
            aria-invalid={!!errors.lastName}
            aria-describedby={errors.lastName ? "lastName-error" : undefined}
          />
          {errors.lastName && (
            <p id="lastName-error" className="text-sm text-destructive">
              {errors.lastName}
            </p>
          )}
        </div>
      </div>

      {/* Artist Name */}
      <div className="space-y-2">
        <Label htmlFor="artistName">
          Artist Name <span className="text-destructive">*</span>
        </Label>
        <Input
          id="artistName"
          type="text"
          placeholder="Your stage name"
          value={formData.artistName}
          onChange={(e) => handleInputChange("artistName", e.target.value)}
          aria-invalid={!!errors.artistName}
          aria-describedby={errors.artistName ? "artistName-error" : undefined}
        />
        {errors.artistName && (
          <p id="artistName-error" className="text-sm text-destructive">
            {errors.artistName}
          </p>
        )}
      </div>

      {/* Date of Birth */}
      <div className="space-y-2">
        <Label>
          Date of Birth <span className="text-destructive">*</span>
        </Label>
        <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-full justify-start text-left font-normal",
                !formData.dateOfBirth && "text-muted-foreground"
              )}
              aria-invalid={!!errors.dateOfBirth}
              aria-describedby={errors.dateOfBirth ? "dob-error" : undefined}
            >
              <CalendarIcon className="mr-2 h-4 w-4" />
              {formData.dateOfBirth ? (
                format(formData.dateOfBirth, "PPP")
              ) : (
                <span>Pick a date</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={formData.dateOfBirth}
              onSelect={(date) => {
                if (!date) return
                setFormData((prev) => ({ ...prev, dateOfBirth: date }))
                if (errors.dateOfBirth) {
                  setErrors((prev) => ({ ...prev, dateOfBirth: undefined }))
                }
                setCalendarOpen(false)
              }}
              disabled={(date) =>
                date > new Date() || date < new Date("1900-01-01")
              }
              captionLayout="dropdown"
              defaultMonth={formData.dateOfBirth || new Date(2000, 0)}
              startMonth={new Date(1940, 0)}
              endMonth={new Date(new Date().getFullYear(), 11)}
            />
          </PopoverContent>
        </Popover>
        {errors.dateOfBirth && (
          <p id="dob-error" className="text-sm text-destructive">
            {errors.dateOfBirth}
          </p>
        )}
      </div>

      {/* Email */}
      <div className="space-y-2">
        <Label htmlFor="email">
          Email <span className="text-destructive">*</span>
        </Label>
        <Input
          id="email"
          type="email"
          placeholder="artist@example.com"
          value={formData.email}
          onChange={(e) => handleInputChange("email", e.target.value)}
          aria-invalid={!!errors.email}
          aria-describedby={errors.email ? "email-error" : undefined}
        />
        {errors.email && (
          <p id="email-error" className="text-sm text-destructive">
            {errors.email}
          </p>
        )}
      </div>

      {/* Payment Email */}
      <div className="space-y-2">
        <Label htmlFor="paymentEmail">
          Payment Email <span className="text-destructive">*</span>
        </Label>
        <Input
          id="paymentEmail"
          type="email"
          placeholder="payment@example.com"
          value={formData.paymentEmail}
          onChange={(e) => handleInputChange("paymentEmail", e.target.value)}
          disabled={sameAsEmail}
          aria-invalid={!!errors.paymentEmail}
          aria-describedby={
            errors.paymentEmail ? "paymentEmail-error" : undefined
          }
        />
        <div className="flex items-center space-x-2">
          <Checkbox
            id="sameAsEmail"
            checked={sameAsEmail}
            onCheckedChange={(checked: boolean) => setSameAsEmail(checked === true)}
          />
          <Label htmlFor="sameAsEmail" className="text-sm font-normal cursor-pointer">
            Same as email address
          </Label>
        </div>
        {errors.paymentEmail && (
          <p id="paymentEmail-error" className="text-sm text-destructive">
            {errors.paymentEmail}
          </p>
        )}
      </div>

      {/* Event Dropdown */}
      <div className="space-y-2">
        <Label htmlFor="event">
          Event <span className="text-destructive">*</span>
        </Label>
        <Select
          value={formData.eventName}
          onValueChange={(value) => {
            setFormData((prev) => ({ ...prev, eventName: value }))
            if (errors.eventName) {
              setErrors((prev) => ({ ...prev, eventName: undefined }))
            }
          }}
        >
          <SelectTrigger
            id="event"
            className="w-full"
            aria-invalid={!!errors.eventName}
            aria-describedby={errors.eventName ? "event-error" : undefined}
          >
            <SelectValue
              placeholder={eventsLoading ? "Loading events..." : "Select an event"}
            />
          </SelectTrigger>
          <SelectContent>
            {events?.map((event) => (
              <SelectItem key={event.id} value={`${event.name}`}>
                {`${event.name}`}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {errors.eventName && (
          <p id="event-error" className="text-sm text-destructive">
            {errors.eventName}
          </p>
        )}
      </div>


      {/* EPK Link */}
      <div className="space-y-2">
        <Label htmlFor="epkLink">
          EPK Link <span className="text-destructive">*</span>
        </Label>
        <Input
          id="epkLink"
          type="url"
          placeholder="https://drive.google.com"
          value={formData.epkLink}
          onChange={(e) => handleInputChange("epkLink", e.target.value)}
          aria-invalid={!!errors.epkLink}
          aria-describedby={errors.epkLink ? "epkLink-error" : undefined}
        />
        <p className="text-xs text-muted-foreground">
          A google drive or a dropbox folder container your Electronic Press Kit. No instagram URL please.
        </p>
        {errors.epkLink && (
          <p id="epkLink-error" className="text-sm text-destructive">
            {errors.epkLink}
          </p>
        )}
      </div>

      {/* Artist Image */}
      <div className="space-y-2">
        <Label htmlFor="artistImage">Artist Image (Optional)</Label>
        <div className="space-y-3">
          {imagePreview ? (
            <div className="relative inline-block">
              <img
                src={imagePreview || "/placeholder.svg"}
                alt="Artist preview"
                className="w-32 h-32 object-cover rounded-lg border border-border"
              />
              <button
                type="button"
                onClick={handleRemoveImage}
                className="absolute -top-2 -right-2 p-1 bg-destructive text-destructive-foreground rounded-full hover:bg-destructive/90 transition-colors"
                aria-label="Remove image"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div
              onClick={() => fileInputRef.current?.click()}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  fileInputRef.current?.click()
                }
              }}
              role="button"
              tabIndex={0}
              className="flex flex-col items-center justify-center w-full h-32 border-2 border-dashed border-border rounded-lg cursor-pointer hover:border-muted-foreground/50 transition-colors"
            >
              <Upload className="h-8 w-8 text-muted-foreground mb-2" />
              <span className="text-sm text-muted-foreground" aria-live="polite">
                {isProcessingImage ? "Optimizing image..." : "Click to upload image"}
              </span>
              <span className="text-xs text-muted-foreground mt-1">JPG, PNG, WebP, GIF, any size</span>
            </div>
          )}
          <input
            ref={fileInputRef}
            id="artistImage"
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            className="hidden"
          />
          {errors.fileImage && (
            <p className="text-sm text-destructive">{errors.fileImage}</p>
          )}
        </div>
      </div>


      {/* Hospitality */}
      {/* <div className="space-y-2">
        <Label htmlFor="hospitality">Hospitality Requirements</Label>
        <Textarea
          id="hospitality"
          placeholder="Any specific requirements for accommodation, meals, transportation, etc."
          value={formData.hospitality}
          onChange={(e) => handleInputChange("hospitality", e.target.value)}
          rows={4}
        />
        <p className="text-xs text-muted-foreground">
          Optional - Let us know any special requirements
        </p>
      </div> */}

      {/* hCaptcha */}
      <div className="space-y-2">
        <Label>
          Verification <span className="text-destructive">*</span>
        </Label>
        <div className="flex justify-start">
          <HCaptcha
            ref={captchaRef}
            sitekey={process.env.NEXT_PUBLIC_HCAPTCHA_SITEKEY || ""}
            onVerify={(token) => handleInputChange("captchaToken", token)}
            onExpire={() => handleInputChange("captchaToken", "")}
            theme="dark"
          />
        </div>
        {errors.captchaToken && (
          <p className="text-sm text-destructive">{errors.captchaToken}</p>
        )}
      </div>

      {/* Action Buttons */}
      <div className="flex flex-col sm:flex-row gap-3 pt-4">
        <Button type="submit" className="flex-1 bg-[rgb(64,64,64)] hover:bg-[rgb(80,80,80)] text-white" disabled={isSubmitting || isProcessingImage}>
          {isSubmitting ? "Submitting..." : isProcessingImage ? "Optimizing image..." : "Submit Registration"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={handleReset}
          disabled={isSubmitting}
        >
          Reset Form
        </Button>
      </div>
    </form>
  )
}
