export function allowRoles(...allowedRoles) {
  return (req, res, next) => {
    // Проверяем, прошёл ли пользователь авторизацию
    if (!req.user) {
      return res.status(401).json({
        message: "Сначала необходимо авторизоваться",
      });
    }

    // Проверяем роль пользователя
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        message: "Недостаточно прав для выполнения действия",
      });
    }

    next();
  };
}
