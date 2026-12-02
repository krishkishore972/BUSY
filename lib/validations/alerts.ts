import { z } from "zod";
export const dismissAlertSchema = z.strictObject({
  episodeId: z.uuid({ error: "Invalid alert. Reload the page and try again." }),
});
