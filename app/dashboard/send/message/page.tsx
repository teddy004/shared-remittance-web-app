"use client"

import { useEffect, useState } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar"
import { ArrowRight } from "lucide-react"

const messageSuggestions = [
  "Happy Birthday!",
  "For school fees",
  "Monthly support",
  "Medical expenses",
  "Thinking of you",
  "Love you!",
]

interface Recipient {
  name: string
  avatar?: string
}

export default function SendMessagePage() {
  const router = useRouter()
  const searchParams = useSearchParams()
  const recipientId = searchParams.get("recipient")
  const amount = searchParams.get("amount")
  const currency = searchParams.get("currency")

  const [message, setMessage] = useState(searchParams.get("message") ?? "")
  const [recipient, setRecipient] = useState<Recipient | null>(null)

  useEffect(() => {
    const loadRecipient = async () => {
      try {
        const res = await fetch(`/api/recipients/${recipientId}`)
        const data = await res.json()
        if (data.success) {
          setRecipient(data.data)
        }
      } catch (error) {
        console.error("[v0] Error loading recipient:", error)
      }
    }
    loadRecipient()
  }, [recipientId])

  if (!recipient) {
    return null
  }

  const goToReview = (text: string) => {
    // Keep everything chosen so far, including the bank and rate
    const params = new URLSearchParams(searchParams)
    params.delete("message")
    if (text.trim()) {
      params.set("message", text.trim())
    }
    router.push(`/dashboard/send/review?${params}`)
  }

  return (
    <div className="container mx-auto space-y-6 p-4 pb-20 md:pb-6">
      <div>
        <h1 className="text-2xl font-bold">Add a Message</h1>
        <p className="text-muted-foreground">Send a personal note with your transfer (optional)</p>
      </div>

      {/* Recipient Card */}
      <Card>
        <CardContent className="flex items-center gap-3 p-4">
          <Avatar className="h-12 w-12">
            <AvatarImage src={recipient.avatar || "/placeholder.svg"} />
            <AvatarFallback className="bg-primary/10 text-primary">
              {recipient.name
                .split(" ")
                .map((n) => n[0])
                .join("")}
            </AvatarFallback>
          </Avatar>
          <div className="flex-1">
            <p className="font-semibold">{recipient.name}</p>
            <p className="text-sm text-muted-foreground">
              Sending {currency === "USD" ? `$${amount}` : amount} {currency}
            </p>
          </div>
        </CardContent>
      </Card>

      {/* Message Input */}
      <Card>
        <CardHeader>
          <CardTitle>Personal Message</CardTitle>
          <CardDescription>This will appear on the transfer receipt</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="relative">
            <Textarea
              placeholder="Write your message here..."
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, 200))}
              className="min-h-[120px] resize-none"
              maxLength={200}
            />
            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
              <span>{message.length}/200 characters</span>
            </div>
          </div>

          {/* Message Suggestions */}
          <div className="space-y-2">
            <p className="text-sm font-medium">Quick suggestions:</p>
            <div className="flex flex-wrap gap-2">
              {messageSuggestions.map((suggestion) => (
                <Button
                  key={suggestion}
                  variant="outline"
                  size="sm"
                  onClick={() => setMessage(suggestion)}
                  className="h-8"
                >
                  {suggestion}
                </Button>
              ))}
            </div>
          </div>

          <div className="flex gap-3">
            <Button onClick={() => goToReview("")} variant="outline" className="h-12 flex-1 bg-transparent">
              Skip
            </Button>
            <Button onClick={() => goToReview(message)} className="h-12 flex-1 gap-2">
              Continue <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
