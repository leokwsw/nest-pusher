import apn from "apn";

const CERT_PATH = "certificate.p12";
const DEVICE_TOKEN =
  "0195ceef78da6e6eb5a26eea105b2dd3d038b7069cf9e50672f68652b08bc096";
const DEFAULT_TOPIC = "com.aryansbtloe.apns-tester.sample.ios";

async function main() {
  console.log("Hello, World!");

  const apns = new apn.Provider({
    pfx: CERT_PATH,
    production: false,
  });

  /*
  // JWT (Token) auth example:
  const apns = new apn.Provider({
    token: {
      key: "AuthKey_RSHBA9D4N9.p8",
      keyId: "RSHBA9D4N9",
      teamId: "F474LTNP59",
    },
    production: false,
  });
  */

  const notification = new apn.Notification();
  notification.alert = { title: "title", body: "body" };
  notification.topic = process.env.APNS_TOPIC || DEFAULT_TOPIC;

  try {
    const response = await apns.send(notification, DEVICE_TOKEN);
    if (response.sent.length > 0) {
      console.log("An alert push has been successfully sent!");
    } else {
      const failure = response.failed[0];
      const reason =
        failure?.response?.reason ||
        failure?.error?.message ||
        "UnknownError";
      console.log(
        "Failed to send a push, APNs reported an error: " + reason
      );
      console.log("Error reason: " + reason);

      switch (reason) {
        case "BadCertificateEnvironment":
          console.log("The client certificate is for the wrong environment.");
          break;
        case "TopicDisallowed":
          console.log(
            "TopicDisallowed: Bundle ID may be incorrect or push notifications may not be enabled."
          );
          break;
        case "BadDeviceToken":
          console.log("BadDeviceToken: The specified device token is invalid.");
          break;
        case "Unregistered":
          console.log("Unregistered: The device token is no longer active.");
          break;
        default:
          console.log("Unhandled error reason: " + reason);
          break;
      }
    }
  } catch (error) {
    if (error instanceof apn.APNError) {
      console.log(
        "Failed to send a push. APNs error: " + (error.message || error)
      );
    } else {
      console.log("Failed to send a push. HTTP request failed: " + error);
    }
  } finally {
    apns.shutdown();
  }
}

main().catch((error) => {
  console.error("Unhandled error:", error);
  process.exit(1);
});
