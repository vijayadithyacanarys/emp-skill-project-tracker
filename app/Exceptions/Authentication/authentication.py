from ..app_exception import BaseAppException

class AuthenticationException(BaseAppException):
    # DEFAULT_LOG_LEVEL = 30
    DEFAULT_HTTP_CODE = 401
    DEFAULT_MESSAGE="Could not Authenticate"
    def __init__(self,message=DEFAULT_MESSAGE,http_code = DEFAULT_HTTP_CODE):
        super().__init__(message,http_code)

class InvalidCredentialsException(AuthenticationException):
    
    def __init__(self):
        super().__init__("Invalid Credentials")

class MissingCredentialsException(AuthenticationException):
    def __init__(self):
        super().__init__("Missing Credentials")

class ExpiredTokenException(AuthenticationException):
    def __init__(self):
        super().__init__("Expired Token")
