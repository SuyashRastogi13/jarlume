package com.jarlume.common.docs;

import com.jarlume.common.exception.ApiError;
import com.jarlume.common.web.ClientZone;
import io.swagger.v3.core.converter.ModelConverters;
import io.swagger.v3.oas.models.OpenAPI;
import io.swagger.v3.oas.models.Operation;
import io.swagger.v3.oas.models.info.Info;
import io.swagger.v3.oas.models.media.Content;
import io.swagger.v3.oas.models.media.MediaType;
import io.swagger.v3.oas.models.media.Schema;
import io.swagger.v3.oas.models.responses.ApiResponse;
import io.swagger.v3.oas.models.security.SecurityRequirement;
import io.swagger.v3.oas.models.security.SecurityScheme;
import io.swagger.v3.oas.models.servers.Server;
import org.springdoc.core.customizers.OpenApiCustomizer;
import org.springdoc.core.utils.SpringDocUtils;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

import java.util.List;

/**
 * The page at /docs: every address of the API, made by springdoc from the controllers themselves,
 * so it can't fall behind the code. The words come from the Javadoc on each method.
 */
@Configuration
public class ApiDocsConfig {

    private static final String TOKEN = "token";
    /** The addresses that need no sign-in; the same ones as in SecurityConfig. */
    private static final List<String> OPEN = List.of("/api/auth/", "/api/public/", "/api/email/unsubscribe", "/s/");

    static {
        // Filled from a header by our own code, so it is not something to type in.
        SpringDocUtils.getConfig().addRequestWrapperToIgnore(ClientZone.class);
    }

    @Bean
    OpenAPI jarlumeApi() {
        return new OpenAPI()
                .info(new Info().title("Jarlume API").version("1.0").description("""
                        Everything the backend of Jarlume, a monthly expense tracker, can do. Built with Java 21, Spring Boot and PostgreSQL.

                        **To try it here:** open **POST /api/auth/login**, press **Try it out** and sign in with your own Jarlume account. \
                        Copy the `token` from the reply, press **Authorize** at the top and paste it. The addresses with a lock then work. \
                        This is the real website, so what you change here changes in your account.

                        Only your own data can be reached: the server takes the account from the token.

                        Code: https://github.com/SuyashRastogi13/jarlume"""))
                // Relative, because Render hands requests on as plain HTTP and the full address would come out wrong.
                .servers(List.of(new Server().url("/").description("This website")))
                .schemaRequirement(TOKEN, new SecurityScheme().type(SecurityScheme.Type.HTTP).scheme("bearer").bearerFormat("JWT")
                        .description("The token from signing in, without the word Bearer."));
    }

    @Bean
    OpenApiCustomizer locksAndErrors() {
        return api -> {
            ModelConverters.getInstance().readAll(ApiError.class).forEach((name, schema) -> api.getComponents().addSchemas(name, schema));
            api.getPaths().forEach((path, item) -> {
                boolean open = OPEN.stream().anyMatch(path::startsWith);
                for (Operation operation : item.readOperations()) {
                    if (!open) operation.addSecurityItem(new SecurityRequirement().addList(TOKEN));
                    if (path.startsWith("/api/")) operation.getResponses().addApiResponse("4XX", new ApiResponse().description("What went wrong, in words for the person")
                            .content(new Content().addMediaType("application/json", new MediaType().schema(new Schema<>().$ref("#/components/schemas/ApiError")))));
                }
            });
        };
    }
}
