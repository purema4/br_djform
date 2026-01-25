import { NextResponse } from "next/server"
import IcalObject from "@/lib/icalObject"
import type {Event} from "@/types/events"
const icalcalendarurl = process.env.NEXT_ICAL_URL || ""

export async function GET() {

  //get ical
  const response = await fetch(icalcalendarurl)
  const icaltext = await response.text()

  const _icalObject = new IcalObject(icaltext)
  const futureEvents = _icalObject.getAllEvents()

  // Filter only future events and sort by date
  const now = new Date()
  const upcoming = futureEvents.
    map((event) => {
      return {
        name: event.summary,
        date: event.startDate.toJSDate(),
        id: event.uid,
      } as Event
    })
    .filter((event) => event.date > now)
    .sort((a, b) => a.date.getTime() - b.date.getTime())

  return NextResponse.json(upcoming)
}
