/**
 * 웹팩 설정 파일
 * 
 * 개발 및 프로덕션 환경에 맞게 최적화된 웹팩 설정을 제공합니다.
 */
const path = require('path');
const HtmlWebpackPlugin = require('html-webpack-plugin');
const { CleanWebpackPlugin } = require('clean-webpack-plugin');
const TerserPlugin = require('terser-webpack-plugin');
const MiniCssExtractPlugin = require('mini-css-extract-plugin');
const CssMinimizerPlugin = require('css-minimizer-webpack-plugin');
const ESLintPlugin = require('eslint-webpack-plugin');
const { BundleAnalyzerPlugin } = require('webpack-bundle-analyzer');

// 환경 변수 설정
const isDevelopment = process.env.NODE_ENV !== 'production';
const shouldAnalyze = process.env.ANALYZE === 'true';

/**
 * 웹팩 기본 설정을 생성하는 함수
 * @param {Object} env - 환경 변수
 * @param {Object} argv - CLI 인자
 * @returns {Object} 웹팩 설정 객체
 */
module.exports = (env, argv) => {
  const isProduction = argv.mode === 'production';

  // 기본 플러그인 설정
  const plugins = [
    // HTML 생성 플러그인
    new HtmlWebpackPlugin({
      template: './public/index.html',
      inject: true,
      minify: isProduction ? {
        removeComments: true,
        collapseWhitespace: true,
        removeRedundantAttributes: true,
        useShortDoctype: true,
        removeEmptyAttributes: true,
        removeStyleLinkTypeAttributes: true,
        keepClosingSlash: true,
        minifyJS: true,
        minifyCSS: true,
        minifyURLs: true,
      } : false,
    }),

    // 빌드 디렉토리 정리 플러그인
    new CleanWebpackPlugin(),

    // ESLint 플러그인 - 일시적으로 비활성화
    /*new ESLintPlugin({
      extensions: ['js'],
      emitWarning: !isProduction,
      failOnError: isProduction,
      eslintPath: 'eslint/use-at-your-own-risk',
      fix: true,
      overrideConfigFile: path.resolve(__dirname, '.eslintrc')
    }),*/
  ];

  // 프로덕션 환경에서만 사용하는 플러그인
  if (isProduction) {
    plugins.push(
      // CSS 추출 플러그인
      new MiniCssExtractPlugin({
        filename: 'styles/[name].[contenthash:8].css',
        chunkFilename: 'styles/[id].[contenthash:8].css',
      })
    );

    // 번들 분석이 활성화된 경우 분석 플러그인 추가
    if (shouldAnalyze) {
      plugins.push(
        new BundleAnalyzerPlugin({
          analyzerMode: 'static',
          reportFilename: 'bundle-report.html',
          openAnalyzer: false,
        })
      );
    }
  }

  return {
    // 진입점 설정
    entry: './src/index.js',

    // 출력 설정
    output: {
      path: path.resolve(__dirname, 'dist'),
      filename: isProduction
        ? 'js/[name].[contenthash:8].js'
        : 'js/[name].bundle.js',
      chunkFilename: isProduction
        ? 'js/[name].[contenthash:8].chunk.js'
        : 'js/[name].chunk.js',
      assetModuleFilename: 'assets/[name].[hash:8][ext]',
      publicPath: '/',
      clean: true,
    },

    // 모듈 규칙 설정
    module: {
      rules: [
        // JavaScript 처리
        {
          test: /\.js$/,
          exclude: /node_modules/,
          use: {
            loader: 'babel-loader',
            options: {
              cacheDirectory: true,
              presets: [
                ['@babel/preset-env', {
                  useBuiltIns: 'usage',
                  corejs: 3,
                  targets: '> 0.25%, not dead',
                }],
              ],
            },
          },
        },

        // CSS 처리
        {
          test: /\.css$/,
          use: [
            isProduction
              ? MiniCssExtractPlugin.loader
              : 'style-loader',
            {
              loader: 'css-loader',
              options: {
                sourceMap: !isProduction,
                importLoaders: 1,
              },
            },
            {
              loader: 'postcss-loader',
              options: {
                sourceMap: !isProduction,
                postcssOptions: {
                  plugins: [
                    'autoprefixer',
                    'postcss-flexbugs-fixes',
                  ],
                },
              },
            },
          ],
        },

        // 이미지 처리
        {
          test: /\.(png|svg|jpg|jpeg|gif|webp)$/i,
          type: 'asset',
          parser: {
            dataUrlCondition: {
              // 10KB 이하는 인라인 데이터 URL로 처리
              maxSize: 10 * 1024,
            },
          },
        },

        // 폰트 처리
        {
          test: /\.(woff|woff2|eot|ttf|otf)$/i,
          type: 'asset/resource',
          generator: {
            filename: 'fonts/[name].[hash:8][ext]',
          },
        },
      ],
    },

    // 플러그인 설정
    plugins,

    // 최적화 설정
    optimization: {
      minimize: isProduction,
      minimizer: [
        // JS 최소화
        new TerserPlugin({
          terserOptions: {
            parse: {
              ecma: 8,
            },
            compress: {
              ecma: 5,
              warnings: false,
              comparisons: false,
              inline: 2,
            },
            mangle: {
              safari10: true,
            },
            output: {
              ecma: 5,
              comments: false,
              ascii_only: true,
            },
          },
          parallel: true,
        }),
        // CSS 최소화
        new CssMinimizerPlugin(),
      ],
      // 코드 분할 설정
      splitChunks: {
        chunks: 'all',
        cacheGroups: {
          vendor: {
            test: /[\\/]node_modules[\\/]/,
            name: 'vendors',
            chunks: 'all',
            enforce: true,
          },
        },
      },
      // 런타임 코드 분리
      runtimeChunk: 'single',
    },

    // 개발 서버 설정
    devServer: {
      static: {
        directory: path.join(__dirname, 'public'),
      },
      historyApiFallback: true,
      compress: true,
      port: 8080,
      hot: true,
      open: true,
      client: {
        overlay: {
          errors: true,
          warnings: false,
        },
      },
    },

    // 모듈 해석 설정
    resolve: {
      extensions: ['.js', '.json'],
      alias: {
        '@': path.resolve(__dirname, 'src'),
        '@core': path.resolve(__dirname, 'src/core'),
        '@ui': path.resolve(__dirname, 'src/ui'),
        '@utils': path.resolve(__dirname, 'src/utils'),
        '@services': path.resolve(__dirname, 'src/services'),
        '@assets': path.resolve(__dirname, 'assets'),
      },
    },

    // 소스맵 설정
    devtool: isProduction ? 'source-map' : 'eval-cheap-module-source-map',

    // 성능 힌트 설정
    performance: {
      hints: isProduction ? 'warning' : false,
      maxAssetSize: 512 * 1024, // 512KB
      maxEntrypointSize: 512 * 1024, // 512KB
    },

    // 통계 설정
    stats: {
      colors: true,
      modules: false,
      children: false,
      chunks: false,
      chunkModules: false,
    },
  };
};