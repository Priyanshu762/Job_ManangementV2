exports.callApiRequest = async (axiosBody) => {
  return new Promise(async (resolve, reject) => {
    try {
      let { method, url, headers, data } = axiosBody;

      const config = {
        url,
        method,
        headers,
        data: ["POST", "PUT", "PATCH"].includes(method.toUpperCase())
          ? data
          : undefined,
        params: method.toUpperCase() === "GET" ? data : undefined, // Send data as query params for GET
      };

      const response = await axios(config);
      return resolve(response.data);
    } catch (error) {
      if (error.response) {
        // Request made and server responded
        console.log("callApiRequest => data : ", error.response.data);
        console.log("callApiRequest => status : ", error.response.status);
        // console.log("", error.response.headers);
      } else if (error.request) {
        // The request was made but no response was received
        console.log("", error.request);
      } else {
        // Something happened in setting up the request that triggered an Error
        console.log("Error", error.message);
      }
      reject({ message: error.response?.data?.message ?? error.message });
    }
  });
};