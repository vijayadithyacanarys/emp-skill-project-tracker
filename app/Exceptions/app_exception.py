class BaseAppException(Exception):
    DEFAULT_MESSAGE = "SOMETHING WENT WRONG"
    DEFAULT_HTTP_CODE = 500
    def __init__(self,message:str,http_code):
        self.message = message or self.DEFAULT_MESSAGE
        self.http_code = http_code or self.DEFAULT_HTTP_CODE


