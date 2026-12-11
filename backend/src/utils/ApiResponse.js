class ApiResponse {
  constructor({ success = true, message = 'OK', data = null, meta = null }) {
    this.success = success;
    this.message = message;
    this.data = data;
    if (meta !== null) {
      this.meta = meta;
    }
    this.timestamp = new Date().toISOString();
  }

  static ok(res, data = null, message = 'OK', meta = null) {
    return res
      .status(200)
      .json(new ApiResponse({ success: true, message, data, meta }));
  }

  static created(res, data = null, message = 'Created', meta = null) {
    return res
      .status(201)
      .json(new ApiResponse({ success: true, message, data, meta }));
  }
}

module.exports = ApiResponse;
