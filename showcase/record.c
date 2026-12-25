/* Graba lo que hace get_next_line de verdad: incluye el archivo original sin
** tocarlo y anota cada read() y cada linea que devuelve, con lo que guarda. */

#include "../get_next_line.h"

static void	quote(const char *key, const char *s, size_t len)
{
	size_t	i;

	printf("\"%s\":\"", key);
	i = 0;
	while (i < len)
	{
		if (s[i] == '\n')
			printf("\\n");
		else if (s[i] == '"' || s[i] == '\\')
			printf("\\%c", s[i]);
		else
			putchar(s[i]);
		i++;
	}
	printf("\"");
}

static ssize_t	spy_read(int fd, void *buf, size_t size)
{
	static int	first = 1;
	ssize_t		n;

	n = read(fd, buf, size);
	if (!first)
		printf(",\n");
	first = 0;
	printf("  {");
	quote("read", buf, n > 0 ? (size_t)n : 0);
	printf("}");
	return (n);
}

static char	*spy_substr(const char *s, unsigned int start, size_t len)
{
	char	*out;

	out = ft_substr(s, start, len);
	printf(",\n  {");
	quote(start == 0 ? "line" : "keep", out, ft_strlen(out));
	printf("}");
	return (out);
}

#define read spy_read
#define ft_substr spy_substr
#include "../get_next_line.c"
#undef read
#undef ft_substr

int	main(int argc, char **argv)
{
	char	*line;
	int		fd;

	if (argc != 2)
		return (1);
	fd = open(argv[1], O_RDONLY);
	if (fd < 0)
		return (1);
	printf("{\"size\":%d,\"events\":[\n", BUFFER_SIZE);
	line = get_next_line(fd);
	while (line)
	{
		free(line);
		line = get_next_line(fd);
	}
	printf("\n]}\n");
	close(fd);
	return (0);
}
