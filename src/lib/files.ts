import * as WebBrowser from "expo-web-browser";
import { SERVER } from "./env";
import { toast } from "./toast";

/** File URLs may come back relative (/media/...) when served by Django itself. */
export const absoluteUrl = (url: string) => (/^https?:\/\//.test(url) ? url : `${SERVER}${url.startsWith("/") ? "" : "/"}${url}`);

/** Open an uploaded file (PDF, image, doc) in the in-app browser, which can preview and share it. */
export async function openFile(url?: string | null) {
  if (!url) return;
  try {
    await WebBrowser.openBrowserAsync(absoluteUrl(url));
  } catch {
    toast.error("Couldn't open the file.");
  }
}
