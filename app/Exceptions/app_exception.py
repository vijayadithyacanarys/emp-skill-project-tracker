class BaseAppException(Exception):
    # DEFAULT_LOG_LEVEL = 50
    DEFAULT_MESSAGE = "SOMETHING WENT WRONG"
    DEFAULT_HTTP_CODE = 500
    def __init__(self,message:str,http_code):
        self.message = message or self.DEFAULT_MESSAGE
        self.http_code = http_code or self.DEFAULT_HTTP_CODE
        # self.log_level = log_level or self.DEFAULT_LOG_LEVEL


