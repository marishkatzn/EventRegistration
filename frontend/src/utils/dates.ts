const timeZone = 'Asia/Manila'
export const date = (value: string) => new Intl.DateTimeFormat('en-PH', {
  timeZone, weekday: 'short', month: 'short', day: 'numeric', year: 'numeric',
}).format(new Date(value))
export const time = (value: string) => new Intl.DateTimeFormat('en-US', {
  timeZone, hour: 'numeric', minute: '2-digit', hour12: true,
}).format(new Date(value))
