<div align="center">
    <img src="https://github.com/15Galan/42_project-readmes/blob/master/banners/cursus/projects/get_next_line-light.png#gh-light-mode-only" alt="Banner claro" />
    <img src="https://github.com/15Galan/42_project-readmes/blob/master/banners/cursus/projects/get_next_line-dark.png#gh-dark-mode-only" alt="Banner oscuro" />
    <br><br>
    <a href='https://profile.intra.42.fr/users/aarcos' target="_blank">
        <img alt='Campus 42 Madrid' src='https://img.shields.io/badge/42-Madrid-black?style=for-the-badge&logo=42&logoColor=white'/>
    </a>
    <img src="https://img.shields.io/badge/C-00599C?style=for-the-badge&logo=c&logoColor=white" />
</div>

---

# get_next_line

> Función de C que devuelve una línea de un descriptor de archivo en cada llamada, sin importar el tamaño del
> archivo ni el `BUFFER_SIZE` usado. Proyecto del *common core* de la 42 School.

---

## 🚂 Míralo funcionando

Descarga [`docs/index.html`](docs/index.html) y ábrelo en el navegador. Un tren trae un mensaje repartido en vagones: cada
vagón es una lectura de `BUFFER_SIZE` letras, las banderas son los saltos de línea y lo que sobra se queda en la mesa
para la línea siguiente. Se puede cambiar el número de letras por vagón.

Los datos salen de ejecutar el código de este repositorio, que no se modifica (`showcase/record.c`). Esta versión visual
está hecha con ayuda de IA para enseñar el proyecto: **no es la entregada en 42 Madrid**.

```bash
python3 showcase/build.py
```

Si cambias la escena (`showcase/world.js`), hay que volver a empaquetarla antes (three.js 0.188.0, licencia MIT):

```bash
npm install --no-save three@0.188.0 esbuild && npx esbuild showcase/world.js --bundle --minify --format=iife --global-name=Tren --outfile=showcase/world.bundle.js
```

---

## 📦 Descripción

`get_next_line(int fd)` lee desde un descriptor de archivo en bloques de `BUFFER_SIZE` bytes y va acumulando lo
leído en un buffer estático que **persiste entre llamadas**. En cada invocación devuelve la siguiente línea
(incluido el `\n` final si lo hay) y guarda el resto para la próxima vez.

## ⚙️ Objetivo del subject

- Prototipo: `char *get_next_line(int fd);`
- Leer una línea completa por llamada, con un `BUFFER_SIZE` configurable en compilación.
- Gestionar la memoria dinámica sin fugas y conservar el estado entre llamadas con una variable estática.
- **Bonus**: una sola variable estática y soporte de varios descriptores a la vez.

## 📁 Estructura del proyecto

```
get_next_line/
├── get_next_line.h             # Prototipos y BUFFER_SIZE (parte obligatoria)
├── get_next_line.c             # get_next_line + gestión de buffer
├── get_next_line_utils.c       # Auxiliares: ft_strlen, ft_strjoin, ft_strchr, ft_substr
├── get_next_line_bonus.h       # Cabecera de la parte bonus
├── get_next_line_bonus.c       # Versión bonus (varios fd)
└── get_next_line_utils_bonus.c # Auxiliares de la parte bonus
```

## 🔧 Compilación

No hay `Makefile`: se compila directamente con `cc`, definiendo `BUFFER_SIZE` con `-D` y añadiendo tu propio
`main`. Parte obligatoria:

```bash
cc -Wall -Wextra -Werror -D BUFFER_SIZE=42 \
   get_next_line.c get_next_line_utils.c main.c -o gnl
```

Parte bonus (varios descriptores en paralelo):

```bash
cc -Wall -Wextra -Werror -D BUFFER_SIZE=42 \
   get_next_line_bonus.c get_next_line_utils_bonus.c main.c -o gnl_bonus
```

## 🧠 Uso

```c
#include "get_next_line.h"
#include <fcntl.h>

int main(void)
{
    int   fd = open("archivo.txt", O_RDONLY);
    char *line;

    while ((line = get_next_line(fd)) != NULL)
    {
        printf("%s", line);
        free(line);
    }
    close(fd);
    return (0);
}
```

La función devuelve una línea (terminada en `\n` si existe) o `NULL` al llegar al final del archivo o ante un
error. Cada línea devuelta debe liberarse con `free`.

## 🧰 Funciones auxiliares

| Función        | Cometido                                               |
|----------------|--------------------------------------------------------|
| `ft_strlen`    | Longitud de una cadena                                 |
| `ft_strjoin`   | Concatena dos cadenas en una nueva reservada con malloc |
| `ft_strchr`    | Busca un carácter (aquí, el `\n`) dentro del buffer    |
| `ft_substr`    | Extrae una subcadena a partir de un índice             |

## 🧑‍💻 Autor

Ariel Arcos — [@0xARCOS](https://github.com/0xARCOS) · Campus 42 Madrid

---

## 📜 Licencia

Proyecto del cursus de 42. Reutilizable con fines educativos o personales.
