import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";

const API_HOST = "https://versionhistory.googleapis.com";
const API_PATH = "v1/chrome/platforms/win64/channels/stable/versions/all/releases";
const API_SEARCH_PARAMS = new URLSearchParams([
  ["order_by", "starttime desc"],
  ["filter", "fraction=1"],
]);

const REMOTE_STORAGE_HOST = "https://chrome-mask-remote-storage.0b101010.services";
const REMOTE_STORAGE_PATH = "current-chrome-major-version.txt";

async function run() {
  const { PURRBLISH_DEPLOY_PASSWORD } = process.env;
  if (!PURRBLISH_DEPLOY_PASSWORD) {
    throw new Error("missing env var PURRBLISH_DEPLOY_PASSWORD");
  }

  try {
    console.info("starting update");
    const apiRequestUrl = new URL(API_PATH, API_HOST);
    apiRequestUrl.search = API_SEARCH_PARAMS.toString();

    console.info("fetching current version from the Google API");
    const apiResponseRaw = await fetch(apiRequestUrl);
    const apiResponse = await apiResponseRaw.json();

    const currentVersion = apiResponse.releases[0].version;
    const currentMajor = currentVersion.split(".")[0];
    console.info(`got response. current major: ${currentMajor}`);

    console.info("fetching current remote settings value");
    const storageRequestUrl = new URL(REMOTE_STORAGE_PATH, REMOTE_STORAGE_HOST);
    const storageResponseRaw = await fetch(storageRequestUrl);
    const storageResponse = (await storageResponseRaw.text()).trim();

    if (storageResponse == currentMajor) {
      console.info("remote settings are up-to-date, bailing");
      return;
    }

    console.info(`remote settings show version ${storageResponse}, updating...`);
    const res = await fetch(storageRequestUrl.toString(), {
      body: currentMajor.toString(),
      method: "PUT",
      headers: new Headers({
        authorization: `Basic ${Buffer.from("_:" + PURRBLISH_DEPLOY_PASSWORD).toString("base64")}`,
      }),
    });

    if (res.status != 204) {
      console.error(`unexpected status code: ${res.status}`);
      console.error(await res.text());
    } else {
      console.info("success");
    }
  } catch (ex) {
    console.error("update task failed");
    throw ex;
  }
}

run();
