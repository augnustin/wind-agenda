import cron from "node-cron";

import { app } from "./app";
import { reset } from "./utils/cache";

const PORT = process.env.PORT || 3000;

cron.schedule("0 0 * * *", async () => {
  console.info("Reseting cache files");
  const deletedFiles = await reset();
  if (deletedFiles.length) {
    console.info(`${deletedFiles} deleted`);
  }
});

app.listen(PORT, () => {
  console.info(`Wind calendar listening on port ${PORT}`);
});
