// Lets the global "Tell VaaNi" bar (and its microphone shortcut) send lab
// phrases like "move 3 right" to the Maths Lab while it is open. The lab
// returns true when it understood the phrase; otherwise the bar handles it
// as a normal page command.

type Handler = (text: string) => boolean;
let handler: Handler | null = null;

export function setLabHandler(h: Handler | null): void {
  handler = h;
}

export function tryLab(text: string): boolean {
  return handler ? handler(text) : false;
}
