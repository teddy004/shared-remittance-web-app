import { type NextRequest, NextResponse } from "next/server"
import { apiClient } from "@/lib/api-client"

export async function POST(request: NextRequest) {
  try {
    const { email } = await request.json()
    const response = await apiClient.auth.sendOTP(email)

    // Never return the code: the caller must prove they received it.
    return NextResponse.json({
      ...response,
      data: response.data && { message: response.data.message },
    })
  } catch (error) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: "SERVER_ERROR",
          message: "Internal server error",
        },
      },
      { status: 500 },
    )
  }
}
