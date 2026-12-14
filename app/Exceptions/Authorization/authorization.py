from ..app_exception import BaseAppException

class AuthorizationException(BaseAppException):
    DEFAULT_LOG_LEVEL = 30
    DEFAULT_HTTP_CODE = 401
    DEFAULT_MESSAGE="Could not Authorize"
    def __init__(self,message=DEFAULT_MESSAGE,http_code = DEFAULT_HTTP_CODE,log_level = DEFAULT_LOG_LEVEL):
        super().__init__(message,http_code,log_level)

class PermissionDeniedException(AuthorizationException):
    def __init__(self):
        super().__int__("Do not have enough permisssion to access this",403)